# Common Integration Map

For the target service, pick 3–5 companions from its row that together form one realistic scenario. IAM and CloudWatch are implicitly in every lab and don't count toward the 3–5. If the target isn't listed, reason from its category (compute, messaging, data, analytics, containers, security) and the closest row.

| Target service | Core features to cover | Common integrations | Suggested scenario |
|---|---|---|---|
| **Step Functions** | Task, Choice, Parallel, Map (inline/distributed), Wait, Retry/Catch, optimized & SDK integrations, JSONata/variables or JSONPath I/O, Standard vs Express, `.waitForTaskToken` | Lambda, DynamoDB, SNS, SQS (DLQ), API Gateway, EventBridge, S3 | Order processing: API GW → SFN → validate (Lambda) → Choice → DynamoDB putItem → SNS notify; Catch → SQS DLQ |
| **Lambda** | Handlers, env vars, layers, versions/aliases, event source mappings, destinations, concurrency, timeouts | API Gateway, S3, DynamoDB, SQS, EventBridge, SNS | Image/file upload processor: S3 upload → Lambda → metadata in DynamoDB → failures to SQS destination |
| **API Gateway** | REST vs HTTP API, Lambda proxy, direct service integrations, stages, throttling, API keys/usage plans, authorizers, CORS | Lambda, DynamoDB, Cognito, Step Functions, CloudWatch | CRUD notes API with Cognito auth and usage plan |
| **EventBridge** | Event bus, rules & patterns, input transformers, archive/replay, Scheduler, Pipes, DLQ | Lambda, SQS, SNS, Step Functions, API destinations, S3 | Order events bus fanning out to billing (Lambda), shipping (SQS), audit (CloudWatch Logs); Scheduler job |
| **SQS** | Standard vs FIFO, visibility timeout, long polling, DLQ & redrive, batch, Lambda ESM, partial batch failures | Lambda, SNS, EventBridge, S3, CloudWatch alarms | SNS fan-out → SQS queues → Lambda workers with DLQ + alarm |
| **SNS** | Topics, subscriptions (email/SQS/Lambda/HTTP), filter policies, FIFO topics, message attributes, DLQ | SQS, Lambda, EventBridge, CloudWatch alarms | Alerting fan-out with filter policies |
| **DynamoDB** | Keys & GSIs, on-demand capacity, conditional writes, TTL, Streams, transactions, PartiQL, PITR | Lambda (Streams), API Gateway, Step Functions, S3 export, Kinesis | Shopping cart table + Streams → Lambda → SNS on order placed |
| **S3** | Buckets, versioning, lifecycle, event notifications, presigned URLs, bucket policies, encryption, replication | Lambda, EventBridge, CloudFront, Athena, Glue | Static site with CloudFront + upload pipeline with presigned URLs |
| **Kinesis Data Streams** | Shards, partition keys, producers, consumers, enhanced fan-out, retention | Lambda, Firehose, S3, DynamoDB, CloudWatch | Clickstream ingestion → Lambda aggregation → DynamoDB; Firehose → S3 |
| **Kinesis Data Firehose** | Delivery streams, buffering, transform Lambda, format conversion, dynamic partitioning | S3, Lambda, Glue Data Catalog, Athena, OpenSearch | Log delivery to S3 in Parquet, queried with Athena |
| **Glue** | Crawlers, Data Catalog, ETL jobs (PySpark), job bookmarks, triggers/workflows | S3, Athena, Step Functions, EventBridge, IAM | Raw CSV in S3 → crawler → ETL to Parquet → Athena query |
| **Athena** | Workgroups, partitions, CTAS, federated queries, result location | S3, Glue Data Catalog, QuickSight, Lambda | Query ALB/CloudTrail-style logs with partitions |
| **ECS (Fargate)** | Task definitions, services, clusters, ALB integration, autoscaling, task roles, logs | ECR, ALB, CloudWatch, Secrets Manager, VPC | Containerized web API behind ALB pulling image from ECR |
| **EKS** | Cluster, managed node groups/Fargate, IRSA/Pod Identity, ingress, add-ons | ECR, ALB (LB Controller), IAM, CloudWatch Container Insights | Deploy sample app with ingress (warn: control plane is hourly-billed) |
| **EC2** | AMIs, instance types, user data, security groups, key pairs/SSM Session Manager, EBS, ASG | VPC, ALB, Auto Scaling, CloudWatch, SSM, S3 | Web tier on ASG behind ALB, access via Session Manager |
| **VPC** | Subnets, route tables, IGW, NAT (warn cost), SGs vs NACLs, endpoints, flow logs | EC2, S3 gateway endpoint, CloudWatch Logs | Public/private two-tier VPC with gateway endpoint and flow logs |
| **RDS / Aurora** | Engines, subnet groups, parameter groups, snapshots, Multi-AZ, read replicas, Secrets Manager | Secrets Manager, Lambda, RDS Proxy, CloudWatch, VPC | Lambda + RDS Proxy reading creds from Secrets Manager |
| **Cognito** | User pools, app clients, hosted UI, JWT, groups, identity pools | API Gateway, Lambda triggers, S3, DynamoDB | Sign-up/sign-in protecting an API |
| **CloudFormation** | Templates, parameters, outputs, change sets, drift, nested stacks, StackSets | S3, IAM, Lambda (custom resources) | Deploy & update a serverless stack via change sets |
| **SAM / CDK** | Build/deploy, local invoke, policy templates, constructs | Lambda, API Gateway, DynamoDB | Same serverless API as IaC |
| **CloudWatch** | Metrics, logs, Logs Insights, alarms, dashboards, metric filters, anomaly detection | SNS, Lambda, EventBridge, EC2 | Metric filter on Lambda errors → alarm → SNS email |
| **Secrets Manager / SSM Parameter Store** | Secrets, rotation, versions, resource policies, parameter hierarchies | Lambda, RDS, ECS, KMS | Rotating DB secret consumed by Lambda |
| **KMS** | CMKs, key policies, grants, envelope encryption, aliases | S3, DynamoDB, Lambda, Secrets Manager | Encrypt S3 objects + DynamoDB with your own key |
| **Bedrock** | Model access, InvokeModel/Converse, Knowledge Bases, Agents, Guardrails | Lambda, S3, API Gateway, OpenSearch Serverless (warn cost) | Q&A API: API GW → Lambda → Bedrock Converse with guardrail |
| **AppSync** | GraphQL schema, resolvers (JS), data sources, subscriptions, auth modes | DynamoDB, Lambda, Cognito | Real-time todo API |
| **SES** | Verified identities, sandbox, templates, configuration sets | Lambda, SNS, EventBridge | Transactional email from Lambda (note sandbox limits) |
| **CodePipeline / CodeBuild** | Pipelines, stages, buildspec, artifacts, approvals | CodeCommit/GitHub connection, S3, Lambda, CloudFormation | CI/CD for a Lambda function |

## Picking rules
- Prefer integrations that the target service calls **natively** (e.g. Step Functions optimized integrations, EventBridge targets, Lambda event sources) — they show off the target's real value.
- Include one **entry point** (how work arrives), one **state/data store**, one **notification or downstream consumer**, and one **failure path** (DLQ, Catch, alarm).
- Skip integrations that need hourly-billed infrastructure unless central to the service; mention them in Extensions instead.
- The page budget (10 pages, max 15) wins: pick 2–4 companions, not all of a row. An entry point is optional if the lab can start the workflow from the console (e.g. **Start execution**).
