package platform

import (
	"context"
	"encoding/json"
	"log/slog"

	"github.com/twmb/franz-go/pkg/kgo"
)

// Producer is a Kafka client for publishing events. Batches go out
// uncompressed: franz-go would pick snappy, which kafkajs (notifications)
// cannot read without an extra codec, and these events are small.
func Producer() (*kgo.Client, error) {
	return kgo.NewClient(
		kgo.SeedBrokers(Brokers()...),
		kgo.RequiredAcks(kgo.AllISRAcks()),
		kgo.ProducerBatchCompression(kgo.NoCompression()),
	)
}

// Publish writes v as JSON to topic, keyed so one entity's events stay in
// order on one partition. It waits for the broker to acknowledge.
func Publish(ctx context.Context, cl *kgo.Client, topic, key string, v any) error {
	body, err := json.Marshal(v)
	if err != nil {
		return err
	}
	return cl.ProduceSync(ctx, &kgo.Record{Topic: topic, Key: []byte(key), Value: body}).FirstErr()
}

// Consumer is a Kafka client in a consumer group, reading topics from the
// start the first time the group is seen.
func Consumer(group string, topics ...string) (*kgo.Client, error) {
	return kgo.NewClient(
		kgo.SeedBrokers(Brokers()...),
		kgo.ConsumerGroup(group),
		kgo.ConsumeTopics(topics...),
		kgo.ConsumeResetOffset(kgo.NewOffset().AtStart()),
		kgo.DisableAutoCommit(),
	)
}

// Consume hands each record to handle until ctx is done. Offsets are
// committed only after a batch is handled, so a crash replays rather than
// loses events: handlers must be idempotent.
func Consume(ctx context.Context, log *slog.Logger, cl *kgo.Client, handle func(context.Context, *kgo.Record) error) {
	for {
		fetches := cl.PollFetches(ctx)
		if ctx.Err() != nil {
			return
		}
		fetches.EachError(func(topic string, p int32, err error) {
			log.Warn("fetch", "topic", topic, "partition", p, "err", err)
		})
		fetches.EachRecord(func(rec *kgo.Record) {
			if err := handle(ctx, rec); err != nil {
				log.Error("handle event", "topic", rec.Topic, "key", string(rec.Key), "offset", rec.Offset, "err", err)
			}
		})
		if err := cl.CommitUncommittedOffsets(ctx); err != nil && ctx.Err() == nil {
			log.Warn("commit offsets", "err", err)
		}
	}
}
