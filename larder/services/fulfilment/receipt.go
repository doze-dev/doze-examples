package main

import (
	"context"
	"fmt"
	"strings"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

func receiptKey(orderID string) string { return "receipts/" + orderID + ".txt" }

// storeReceipt writes a plain-text receipt to the receipts bucket, where
// the customer's order page and the accountants both find it.
func (s *server) storeReceipt(ctx context.Context, o order) error {
	var b strings.Builder
	fmt.Fprintf(&b, "LARDER — groceries at your door within the hour\n\n")
	fmt.Fprintf(&b, "Order    %s\nDate     %s\nCustomer %s\n\n", o.ID, o.CreatedAt.Format("2 Jan 2006 15:04"), o.Email)
	for _, it := range o.Items {
		fmt.Fprintf(&b, "%3d x %-28s %-8s %8s\n", it.Qty, it.Name, it.Unit, pounds(it.PricePence*int64(it.Qty)))
	}
	fmt.Fprintf(&b, "\n%-43s %8s\n", "Total", pounds(o.TotalPence))
	fmt.Fprintf(&b, "Paid by card ending %s\n", o.CardLast4)

	_, err := s.s3.PutObject(ctx, &s3.PutObjectInput{
		Bucket:      &s.receipts,
		Key:         aws.String(receiptKey(o.ID)),
		Body:        strings.NewReader(b.String()),
		ContentType: aws.String("text/plain; charset=utf-8"),
	})
	if err == nil {
		s.log.Info("receipt stored", "order", o.ID, "bucket", s.receipts, "key", receiptKey(o.ID))
	}
	return err
}

func pounds(pence int64) string { return fmt.Sprintf("£%d.%02d", pence/100, pence%100) }
