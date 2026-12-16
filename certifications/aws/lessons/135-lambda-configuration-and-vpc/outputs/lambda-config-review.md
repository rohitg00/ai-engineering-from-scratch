# Lambda configuration review

- Function:
- Quota page checked (date):
- Memory (MB) / timeout (s) / runtime / handler / layers:

## Timeout chain

| Component | Timeout | Must be longer than |
|---|---|---|
| Caller | | |
| Function | | |
| SQS visibility timeout | | 6 x function timeout + batch window |

## Network paths

| Called service | Path (VPC endpoint / NAT / none) |
|---|---|
| | |

## Environment variables

| Name | Configuration or secret | Where it should live |
|---|---|---|
| | | |
