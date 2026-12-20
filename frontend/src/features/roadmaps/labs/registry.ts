import { labSchema, type Lab } from "./schema";

/**
 * Every hands-on lab guide, by service id. Each file is loaded only when its service's drawer opens,
 * so the roadmap page doesn't carry every guide. To add one: run the `aws-lab-guide-json` skill, which
 * writes `labs/<service-id>.json`, and add a line here.
 */
const LAB_LOADERS: Readonly<Record<string, () => Promise<{ default: unknown }>>> = {
  acm: () => import("./acm.json"),
  amplify: () => import("./amplify.json"),
  apigateway: () => import("./apigateway.json"),
  appconfig: () => import("./appconfig.json"),
  beanstalk: () => import("./beanstalk.json"),
  cdk: () => import("./cdk.json"),
  cli: () => import("./cli.json"),
  cloudformation: () => import("./cloudformation.json"),
  cloudshell: () => import("./cloudshell.json"),
  codeartifact: () => import("./codeartifact.json"),
  codebuild: () => import("./codebuild.json"),
  codedeploy: () => import("./codedeploy.json"),
  codepipeline: () => import("./codepipeline.json"),
  cognito: () => import("./cognito.json"),
  dynamodb: () => import("./dynamodb.json"),
  "ebs-efs": () => import("./ebs-efs.json"),
  ec2: () => import("./ec2.json"),
  ecr: () => import("./ecr.json"),
  ecs: () => import("./ecs.json"),
  eks: () => import("./eks.json"),
  elasticache: () => import("./elasticache.json"),
  elb: () => import("./elb.json"),
  eventbridge: () => import("./eventbridge.json"),
  firehose: () => import("./firehose.json"),
  glacier: () => import("./glacier.json"),
  iam: () => import("./iam.json"),
  kinesis: () => import("./kinesis.json"),
  kms: () => import("./kms.json"),
  lambda: () => import("./lambda.json"),
  privatelink: () => import("./privatelink.json"),
  rds: () => import("./rds.json"),
  route53: () => import("./route53.json"),
  s3: () => import("./s3.json"),
  sam: () => import("./sam.json"),
  secretsmanager: () => import("./secretsmanager.json"),
  sns: () => import("./sns.json"),
  sqs: () => import("./sqs.json"),
  ssm: () => import("./ssm.json"),
  stepfunctions: () => import("./stepfunctions.json"),
  sts: () => import("./sts.json"),
  vpc: () => import("./vpc.json"),
  waf: () => import("./waf.json"),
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
