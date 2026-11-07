"""fulfilment gets paid orders out of the door.

A settled payment becomes a pick list on the "pick-lists" SQS queue; the
warehouse loop picks and packs it, files the receipt in S3 and hands the order
to a driver, reporting each step to the orders service.
"""
