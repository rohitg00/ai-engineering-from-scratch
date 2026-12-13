# Data in transit review

| Path (client to service) | Encryption | Minimum TLS or protocol | Private path (endpoint, PrivateLink, Client VPN, Verified Access) | How it is enforced | Test that must fail |
|---|---|---|---|---|---|
| | | | | | |

## Bucket policy conditions

- aws:SecureTransport deny in place:
- aws:SourceVpce or aws:SourceVpc condition:

## Endpoint policy

- Buckets or resources the endpoint allows:
- Data exfiltration case it prevents:
