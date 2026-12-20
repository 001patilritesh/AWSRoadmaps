"""Draws a lab guide's architecture diagram as a PNG, with the official AWS icons.

Reads `architecture` from a lab file (frontend/src/features/roadmaps/labs/<service>.json) and writes
frontend/public/labs/<service>/architecture.png, which the drawer shows (ADR 0012).

    python -I scripts/draw_lab_diagram.py frontend/src/features/roadmaps/labs/vpc.json

Needs Graphviz (`dot` on PATH; `scoop install graphviz`) and the `diagrams` library
(`pip install diagrams`, e.g. in .dev/venv-diagrams).

Each node's picture is its `diagramIcon` ("aws.network.InternetGateway": a module under `diagrams.`
and a class), else the default for its `icon`, else a person. `group` nests nodes in boxes, outermost
first (["AWS Cloud — us-east-1", "VPC 10.0.0.0/16", "Public subnet"]). Flow hops are numbered in
order; `failure` hops are red and dashed, `logs` hops gray and dotted.
"""

import argparse
import importlib
import json
import sys
from pathlib import Path
from typing import Any

from diagrams import Cluster, Diagram, Edge, Node

REPO = Path(__file__).resolve().parent.parent
OUTPUT_DIR = REPO / "frontend" / "public" / "labs"

#: Default `diagrams` class for each icon name in frontend/public/aws-icons/.
ICON_CLASSES = {
    "apigateway": "aws.network.APIGateway",
    "cloudfront": "aws.network.CloudFront",
    "cloudwatch": "aws.management.Cloudwatch",
    "cognito": "aws.security.Cognito",
    "dynamodb": "aws.database.Dynamodb",
    "ec2": "aws.compute.EC2",
    "ecr": "aws.compute.ECR",
    "ecs": "aws.compute.ECS",
    "elb": "aws.network.ELB",
    "eventbridge": "aws.integration.Eventbridge",
    "iam": "aws.security.IAM",
    "kinesis": "aws.analytics.KinesisDataStreams",
    "kms": "aws.security.KMS",
    "lambda": "aws.compute.Lambda",
    "rds": "aws.database.RDS",
    "route53": "aws.network.Route53",
    "s3": "aws.storage.SimpleStorageServiceS3",
    "secretsmanager": "aws.security.SecretsManager",
    "sns": "aws.integration.SimpleNotificationServiceSns",
    "sqs": "aws.integration.SimpleQueueServiceSqs",
    "stepfunctions": "aws.integration.StepFunctions",
    "vpc": "aws.network.VPC",
}
PERSON = "onprem.client.User"

GRAPH = {"fontsize": "22", "pad": "0.5", "nodesep": "0.8", "ranksep": "1.1", "bgcolor": "white"}
EDGE_STYLES: dict[str, dict[str, str]] = {
    "data": {"color": "#232f3e"},
    "failure": {
        "color": "firebrick",
        "style": "dashed",
        "fontcolor": "firebrick",
        "constraint": "false",  # the way back must not reshape the layout
    },
    "logs": {"color": "gray50", "style": "dotted", "fontcolor": "gray40"},
}


def node_class(spec: dict[str, Any]) -> type[Node]:
    path = spec.get("diagramIcon") or ICON_CLASSES.get(spec.get("icon", ""), PERSON)
    module, _, name = path.rpartition(".")
    cls = getattr(importlib.import_module(f"diagrams.{module}"), name, None)
    if cls is None:
        sys.exit(f"Unknown diagrams class {path!r} for node {spec['id']!r}")
    return cls  # type: ignore[no-any-return]


def draw_groups(tree: dict[str, Any], nodes: dict[str, Node]) -> None:
    """Creates the nodes of one box, then its inner boxes, each inside its own Cluster."""
    for spec in tree["nodes"]:
        nodes[spec["id"]] = node_class(spec)(spec["label"])
    for name, child in tree["children"].items():
        with Cluster(name, graph_attr={"fontsize": "16", "margin": "18"}):
            draw_groups(child, nodes)


def group_tree(specs: list[dict[str, Any]]) -> dict[str, Any]:
    root: dict[str, Any] = {"nodes": [], "children": {}}
    for spec in specs:
        box = root
        for name in spec.get("group", []):
            box = box["children"].setdefault(name, {"nodes": [], "children": {}})
        box["nodes"].append(spec)
    return root


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("lab", type=Path, help="the lab JSON file")
    lab = json.loads(parser.parse_args().lab.read_text(encoding="utf-8"))
    architecture = lab["architecture"]
    out_dir = OUTPUT_DIR / lab["service"]
    out_dir.mkdir(parents=True, exist_ok=True)

    with Diagram(
        lab["title"],
        filename=str(out_dir / "architecture"),
        outformat="png",
        show=False,
        direction="LR",
        graph_attr=GRAPH,
    ):
        nodes: dict[str, Node] = {}
        draw_groups(group_tree(architecture["nodes"]), nodes)
        for number, hop in enumerate(architecture["flow"], start=1):
            style = EDGE_STYLES[hop.get("kind", "data")]
            nodes[hop["from"]] >> Edge(label=f"{number}. {hop['label']}", **style) >> nodes[hop["to"]]

    print(out_dir / "architecture.png")


if __name__ == "__main__":
    main()
