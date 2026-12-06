package platform

import (
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/credentials"
)

// AWS returns an SDK config for the endpoint in AWS_ENDPOINT_URL, the same
// variable the AWS CLI and every SDK read. Locally that is doze's AWS, which
// takes any credentials.
func AWS() aws.Config {
	return aws.Config{
		Region:       Env("AWS_REGION", "eu-west-2"),
		Credentials:  credentials.NewStaticCredentialsProvider("market", "market", ""),
		BaseEndpoint: aws.String(MustEnv("AWS_ENDPOINT_URL")),
	}
}
