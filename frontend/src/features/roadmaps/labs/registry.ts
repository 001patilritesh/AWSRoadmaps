import { labSchema, type Lab } from "./schema";

/**
 * Every hands-on lab guide, by service id. Each file is loaded only when its service's drawer opens,
 * so the roadmap page doesn't carry every guide. To add one: run the `aws-lab-guide-json` skill, which
 * writes `labs/<service-id>.json`, and add a line here.
 */
const LAB_LOADERS: Readonly<Record<string, () => Promise<{ default: unknown }>>> = {
  apigateway: () => import("./apigateway.json"),
  cli: () => import("./cli.json"),
  cloudshell: () => import("./cloudshell.json"),
  dynamodb: () => import("./dynamodb.json"),
  "ebs-efs": () => import("./ebs-efs.json"),
  ec2: () => import("./ec2.json"),
  elasticache: () => import("./elasticache.json"),
  elb: () => import("./elb.json"),
  eventbridge: () => import("./eventbridge.json"),
  firehose: () => import("./firehose.json"),
  glacier: () => import("./glacier.json"),
  iam: () => import("./iam.json"),
  kinesis: () => import("./kinesis.json"),
  lambda: () => import("./lambda.json"),
  rds: () => import("./rds.json"),
  route53: () => import("./route53.json"),
  s3: () => import("./s3.json"),
  sns: () => import("./sns.json"),
  sqs: () => import("./sqs.json"),
  stepfunctions: () => import("./stepfunctions.json"),
  sts: () => import("./sts.json"),
  vpc: () => import("./vpc.json"),
};

export const LAB_SERVICE_IDS: readonly string[] = Object.keys(LAB_LOADERS);

export function hasLab(serviceId: string): boolean {
  return Object.hasOwn(LAB_LOADERS, serviceId);
}

/** The service's lab guide, checked against the schema; undefined when it has none yet. */
export async function loadLab(serviceId: string): Promise<Lab | undefined> {
  if (!hasLab(serviceId)) {
    return undefined;
  }
  const file = await LAB_LOADERS[serviceId]();
  return labSchema.parse(file.default);
}
