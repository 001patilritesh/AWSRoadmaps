# Syllabus: the official AWS exam guides

**Every roadmap and lab in this project is built from these guides, and only these.** Each guide is
AWS's own description of an exam: who it is for, its content domains and their weights, the task
statements, and the AWS services in scope.

- Checked against AWS's [exam guide index](https://docs.aws.amazon.com/aws-certification/latest/examguides/exam-guides.html)
  on **2026-12-20**.
- The machine-readable copy of this table, used by the site and the tests, is
  [`frontend/src/features/roadmaps/data/certifications.json`](../../frontend/src/features/roadmaps/data/certifications.json).
  Change that file first; then update this page.
- The guides belong to AWS and are not committed here. Download all of them as PDFs into
  `docs/syllabus/pdfs/` (git-ignored) with:
  ```powershell
  py -I scripts\fetch_exam_guides.py
  ```
  or just some: `py -I scripts\fetch_exam_guides.py SAA-C03 DVA-C03`.

## Foundational

### CLF-C02 · AWS Certified Cloud Practitioner
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02.pdf)

| Domain | Weight |
|--------|-------:|
| 1. Cloud Concepts | 24% |
| 2. Security and Compliance | 30% |
| 3. Cloud Technology and Services | 34% |
| 4. Billing, Pricing, and Support | 12% |

### AIF-C01 · AWS Certified AI Practitioner
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-practitioner-01/ai-practitioner-01.pdf)

| Domain | Weight |
|--------|-------:|
| 1. Fundamentals of AI and ML | 20% |
| 2. Fundamentals of GenAI | 24% |
| 3. Applications of Foundation Models | 28% |
| 4. Guidelines for Responsible AI | 14% |
| 5. Security, Compliance, and Governance for AI Solutions | 14% |

## Associate

### SAA-C03 · AWS Certified Solutions Architect - Associate
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.pdf)

| Domain | Weight |
|--------|-------:|
| 1. Design Secure Architectures | 30% |
| 2. Design Resilient Architectures | 26% |
| 3. Design High-Performing Architectures | 24% |
| 4. Design Cost-Optimized Architectures | 20% |

### DVA-C03 · AWS Certified Developer - Associate ✅ roadmap ready
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/developer-associate-03/developer-associate-03.pdf)

| Domain | Weight |
|--------|-------:|
| 1. Development with AWS Services | 30% |
| 2. Security | 26% |
| 3. Testing and Deployment | 22% |
| 4. Troubleshooting and Optimization | 22% |

### SOA-C03 · AWS Certified CloudOps Engineer - Associate
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03.pdf)

| Domain | Weight |
|--------|-------:|
| 1. Monitoring, Logging, Analysis, Remediation, and Performance Optimization | 22% |
| 2. Reliability and Business Continuity | 22% |
| 3. Deployment, Provisioning, and Automation | 22% |
| 4. Security and Compliance | 16% |
| 5. Networking and Content Delivery | 18% |

### DEA-C01 · AWS Certified Data Engineer - Associate
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.pdf)

| Domain | Weight |
|--------|-------:|
| 1. Data Ingestion and Transformation | 34% |
| 2. Data Store Management | 26% |
| 3. Data Operations and Support | 22% |
| 4. Data Security and Governance | 18% |

### MLA-C02 · AWS Certified Machine Learning Engineer - Associate
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.pdf)

| Domain | Weight |
|--------|-------:|
| 1. Data Preparation for ML and AI | 28% |
| 2. ML Model and Foundation Model (FM) Development | 24% |
| 3. Deployment and Orchestration of ML and AI Workflows | 24% |
| 4. Operating, Monitoring, and Securing ML and AI Solutions | 24% |

## Professional

### SAP-C03 · AWS Certified Solutions Architect - Professional
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03.pdf)

| Domain | Weight |
|--------|-------:|
| 1. Architecture Design and Implementation Built for the Cloud | 25% |
| 2. Security, Compliance, and Governance | 25% |
| 3. Cost-Optimized Architecture Design | 15% |
| 4. Resilience, Migration, and Business Continuity | 15% |
| 5. Operational Excellence and Automation | 20% |

### DOP-C02 · AWS Certified DevOps Engineer - Professional
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.pdf)

| Domain | Weight |
|--------|-------:|
| 1. SDLC Automation | 22% |
| 2. Configuration Management and IaC | 17% |
| 3. Resilient Cloud Solutions | 15% |
| 4. Monitoring and Logging | 15% |
| 5. Incident and Event Response | 14% |
| 6. Security and Compliance | 17% |

### AIP-C01 · AWS Certified Generative AI Developer - Professional
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-professional-01/ai-professional-01.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)

| Domain | Weight |
|--------|-------:|
| 1. Foundation Model Integration, Data Management, and Compliance | 31% |
| 2. Implementation and Integration | 26% |
| 3. AI Safety, Security, and Governance | 20% |
| 4. Operational Efficiency and Optimization for GenAI Applications | 12% |
| 5. Testing, Validation, and Troubleshooting | 11% |

## Specialty

### SCS-C03 · AWS Certified Security - Specialty
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/security-specialty-03/security-specialty-03.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/security-specialty-03/security-specialty-03.pdf)

| Domain | Weight |
|--------|-------:|
| 1. Detection | 16% |
| 2. Incident Response | 14% |
| 3. Infrastructure Security | 18% |
| 4. Identity and Access Management | 20% |
| 5. Data Protection | 18% |
| 6. Security Foundations and Governance | 14% |

### ANS-C01 · AWS Certified Advanced Networking - Specialty (retires December 31, 2026)
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/advanced-networking-specialty-01/advanced-networking-specialty-01.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/advanced-networking-specialty-01/advanced-networking-specialty-01.pdf)

| Domain | Weight |
|--------|-------:|
| 1. Network Design | 30% |
| 2. Network Implementation | 26% |
| 3. Network Management and Operation | 20% |
| 4. Network Security, Compliance, and Governance | 24% |

## Business

### AIB-C01 · AWS Certified AI Business Strategist (beta)
[Exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) · [PDF](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.pdf)

| Domain | Weight |
|--------|-------:|
| 1. AI Fundamentals and Literacy | 24% |
| 2. AI Strategy and Business Value Creation | 28% |
| 3. AI Governance and Responsible AI Leadership | 24% |
| 4. Business Readiness, Leadership, and AI Transformation | 24% |
