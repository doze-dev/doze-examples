// fulfilment gets paid orders out of the door. A settled payment becomes a
// pick list on the "pick-lists" SQS queue, the warehouse loop picks and packs
// it, files the receipt in S3 and hands the order to a driver.
package main

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/sqs"
	"github.com/doze-dev/doze-examples/larder/platform"
	"github.com/doze-dev/doze-examples/larder/platform/events"
	"github.com/twmb/franz-go/pkg/kgo"
)

type server struct {
	log      *slog.Logger
	orders   *ordersClient
	sqs      *sqs.Client
	s3       *s3.Client
	queueURL string
	receipts string
}

func main() {
	log := platform.Logger("fulfilment")
	ctx, stop := platform.Context()
	defer stop()

	cfg := platform.AWS()
	s := &server{
		log:      log,
		orders:   &ordersClient{base: platform.MustEnv("ORDERS_URL"), http: &http.Client{Timeout: 10 * time.Second}},
		sqs:      sqs.NewFromConfig(cfg),
		s3:       s3.NewFromConfig(cfg, func(o *s3.Options) { o.UsePathStyle = true }),
		receipts: platform.MustEnv("RECEIPTS_BUCKET"),
	}
	queue, err := s.sqs.GetQueueUrl(ctx, &sqs.GetQueueUrlInput{QueueName: aws.String(platform.MustEnv("PICK_LISTS_QUEUE"))})
	if err != nil {
		log.Error("find queue", "err", err)
		os.Exit(1)
	}
	s.queueURL = aws.ToString(queue.QueueUrl)

	consumer, err := platform.Consumer("fulfilment", events.PaymentsSettled)
	if err != nil {
		log.Error("kafka", "err", err)
		os.Exit(1)
	}
	defer consumer.Close()
	go platform.Consume(ctx, log, consumer, s.onSettled)
	go s.warehouse(ctx)

	mux := http.NewServeMux()
	mux.HandleFunc("GET /receipts/{order}", s.receipt)
	if err := platform.Serve(ctx, log, mux); err != nil {
		log.Error("serve", "err", err)
		os.Exit(1)
	}
}

// pickList is what the warehouse works from.
type pickList struct {
	OrderID string `json:"order_id"`
	Lines   []item `json:"lines"`
}

// onSettled queues a pick list for a paid order.
func (s *server) onSettled(ctx context.Context, rec *kgo.Record) error {
	var p events.PaymentResult
	if err := json.Unmarshal(rec.Value, &p); err != nil {
		return err
	}
	o, err := s.orders.get(ctx, p.OrderID)
	if err != nil {
		return err
	}
	body, _ := json.Marshal(pickList{OrderID: o.ID, Lines: o.Items})
	_, err = s.sqs.SendMessage(ctx, &sqs.SendMessageInput{QueueUrl: &s.queueURL, MessageBody: aws.String(string(body))})
	if err == nil {
		s.log.Info("pick list queued", "order", o.ID, "lines", len(o.Items))
	}
	return err
}

// warehouse drains the pick-lists queue. A message is deleted only once the
// order is out for delivery; if anything fails it comes back after the
// visibility timeout and is tried again.
func (s *server) warehouse(ctx context.Context) {
	for ctx.Err() == nil {
		out, err := s.sqs.ReceiveMessage(ctx, &sqs.ReceiveMessageInput{
			QueueUrl:            &s.queueURL,
			MaxNumberOfMessages: 5,
			WaitTimeSeconds:     10, // long poll: an idle warehouse makes one call every ten seconds
		})
		if err != nil {
			if ctx.Err() == nil {
				s.log.Warn("receive pick lists", "err", err)
				time.Sleep(2 * time.Second)
			}
			continue
		}
		for _, m := range out.Messages {
			var pl pickList
			if err := json.Unmarshal([]byte(aws.ToString(m.Body)), &pl); err != nil {
				s.log.Error("bad pick list", "err", err)
				continue
			}
			if err := s.fulfil(ctx, pl); err != nil {
				s.log.Error("fulfil", "order", pl.OrderID, "err", err)
				continue
			}
			s.sqs.DeleteMessage(ctx, &sqs.DeleteMessageInput{QueueUrl: &s.queueURL, ReceiptHandle: m.ReceiptHandle})
		}
	}
}

func (s *server) fulfil(ctx context.Context, pl pickList) error {
	time.Sleep(time.Second) // someone walks the aisles
	if err := s.orders.setStatus(ctx, pl.OrderID, "packed", "picked by the warehouse"); err != nil {
		return err
	}
	o, err := s.orders.get(ctx, pl.OrderID)
	if err != nil {
		return err
	}
	if err := s.storeReceipt(ctx, o); err != nil {
		return err
	}
	return s.orders.setStatus(ctx, pl.OrderID, "out-for-delivery", "with the driver")
}

func (s *server) receipt(w http.ResponseWriter, r *http.Request) {
	obj, err := s.s3.GetObject(r.Context(), &s3.GetObjectInput{Bucket: &s.receipts, Key: aws.String(receiptKey(r.PathValue("order")))})
	if err != nil {
		platform.Error(w, http.StatusNotFound, "no receipt yet")
		return
	}
	defer obj.Body.Close()
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	io.Copy(w, obj.Body)
}
