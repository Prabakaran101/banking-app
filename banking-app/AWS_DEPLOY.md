# AWS Deployment Guide — SecurBank

This guide walks you through deploying SecurBank on AWS using **EC2 + RDS**, which is the most interview-relevant architecture. It requires only the AWS Free Tier.

---

## Architecture on AWS

```
Internet
   │
   ▼
┌──────────────────────────────────────────────────────┐
│  VPC  (e.g. 10.0.0.0/16)                            │
│                                                      │
│  ┌──────────────────┐      ┌──────────────────────┐  │
│  │  Public Subnet   │      │  Private Subnet      │  │
│  │                  │      │                      │  │
│  │  EC2 t2.micro    │ ───► │  RDS MySQL 8.0       │  │
│  │  (Docker)        │      │  db.t3.micro         │  │
│  │  Nginx + App     │      │  Multi-AZ optional   │  │
│  └──────────────────┘      └──────────────────────┘  │
│         │                                            │
└─────────┼────────────────────────────────────────────┘
          │
     Elastic IP
          │
       Port 80/443
```

---

## Step 1: Create VPC & Subnets

```bash
# You can use the default VPC for demo purposes
# For production, create a VPC with:
#   - 1 public subnet  (for EC2)
#   - 2 private subnets in different AZs (required for RDS subnet group)
```

In AWS Console → VPC → Create VPC:
- Name: `securbank-vpc`
- IPv4 CIDR: `10.0.0.0/16`
- Create 3 subnets:
  - `securbank-public-1a`  → 10.0.1.0/24 → us-east-1a  (public)
  - `securbank-private-1a` → 10.0.2.0/24 → us-east-1a  (private)
  - `securbank-private-1b` → 10.0.3.0/24 → us-east-1b  (private — needed for RDS)

---

## Step 2: Security Groups

### EC2 Security Group (`securbank-ec2-sg`)
| Type  | Protocol | Port  | Source      |
|-------|----------|-------|-------------|
| SSH   | TCP      | 22    | Your IP/32  |
| HTTP  | TCP      | 80    | 0.0.0.0/0   |
| HTTPS | TCP      | 443   | 0.0.0.0/0   |

### RDS Security Group (`securbank-rds-sg`)
| Type         | Protocol | Port | Source              |
|--------------|----------|------|---------------------|
| MySQL/Aurora | TCP      | 3306 | securbank-ec2-sg    |

> **Important**: Source is the EC2 security group ID, not an IP range.

---

## Step 3: Create RDS MySQL Instance

AWS Console → RDS → Create database:

```
Engine:           MySQL 8.0
Template:         Free tier
DB instance ID:   securbank-db
Master username:  admin
Master password:  <strong password>

Instance class:   db.t3.micro
Storage:          20 GB gp2

VPC:              securbank-vpc
Subnet group:     Create new → select both private subnets
Public access:    NO
Security group:   securbank-rds-sg

Initial DB name:  bankingdb
```

Wait ~5 minutes. Note the **Endpoint** under "Connectivity & security" — looks like:
```
securbank-db.xxxxxxxxxxxx.us-east-1.rds.amazonaws.com
```

---

## Step 4: Launch EC2 Instance

AWS Console → EC2 → Launch instance:

```
Name:             securbank-app
AMI:              Amazon Linux 2023 (free tier)
Instance type:    t2.micro
Key pair:         Create new → download .pem file
Network:          securbank-vpc
Subnet:           securbank-public-1a
Auto-assign IP:   Enable
Security group:   securbank-ec2-sg
Storage:          20 GB gp3
```

### Allocate & attach Elastic IP (optional but recommended)
EC2 → Elastic IPs → Allocate → Associate → select your instance.

---

## Step 5: Install Docker on EC2

```bash
# SSH into instance
ssh -i your-key.pem ec2-user@<ELASTIC_IP>

# Install Docker
sudo dnf update -y
sudo dnf install -y docker git make
sudo systemctl start docker
sudo systemctl enable docker
sudo usermod -aG docker ec2-user

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" \
  -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Log out and back in for docker group to take effect
exit
ssh -i your-key.pem ec2-user@<ELASTIC_IP>

# Verify
docker --version
docker-compose --version
```

---

## Step 6: Load DB Schema into RDS

From your EC2 instance (RDS is in private subnet — only reachable from EC2):

```bash
# Install MySQL client
sudo dnf install -y mysql

# Apply schema
mysql -h YOUR_RDS_ENDPOINT -u admin -p bankingdb < scripts/init.sql
# Enter password when prompted
```

---

## Step 7: Deploy the App

```bash
# Clone your repo
git clone https://github.com/YOUR_USERNAME/securbank.git
cd securbank

# Create .env.rds
cat > .env.rds << EOF
RDS_ENDPOINT=securbank-db.xxxx.us-east-1.rds.amazonaws.com
RDS_PORT=3306
RDS_DB_NAME=bankingdb
RDS_USER=admin
RDS_PASSWORD=your_rds_password
FRONTEND_URL=http://YOUR_ELASTIC_IP
REACT_APP_API_URL=http://YOUR_ELASTIC_IP/api
JWT_SECRET=$(openssl rand -hex 32)
EOF

# Start with RDS
make rds-up
# or:
docker-compose -f docker-compose.rds.yml --env-file .env.rds up --build -d
```

---

## Step 8: Verify deployment

```bash
# Check containers are running
docker ps

# Check backend health
curl http://localhost/api/health

# Expected response:
# {"status":"ok","env":"production","db":"rds"}

# Tail logs
docker-compose -f docker-compose.rds.yml logs -f backend
```

Open browser: `http://YOUR_ELASTIC_IP`

---

## Optional: Add HTTPS with Let's Encrypt

```bash
# Requires a real domain pointing to your Elastic IP
sudo dnf install -y certbot

# Get certificate
sudo certbot certonly --standalone -d yourdomain.com

# Certs will be at:
# /etc/letsencrypt/live/yourdomain.com/fullchain.pem
# /etc/letsencrypt/live/yourdomain.com/privkey.pem

# Mount certs into nginx container — update docker-compose.rds.yml:
# volumes:
#   - /etc/letsencrypt/live/yourdomain.com:/etc/nginx/certs:ro
```

---

## Cost estimate (Free Tier)

| Resource        | Free tier           | After free tier |
|-----------------|---------------------|-----------------|
| EC2 t2.micro    | 750 hrs/month       | ~$8.50/month    |
| RDS db.t3.micro | 750 hrs/month       | ~$13/month      |
| EBS 20 GB       | 30 GB/month         | ~$1.60/month    |
| Data transfer   | 1 GB/month out free | $0.09/GB        |

**Total for demo/interview: $0 (within free tier)**

---

## Tear Down (avoid charges)

```bash
# Stop Docker on EC2
docker-compose -f docker-compose.rds.yml down

# In AWS Console:
# 1. RDS → Delete instance (skip final snapshot for demo)
# 2. EC2 → Terminate instance
# 3. EC2 → Release Elastic IP
```
