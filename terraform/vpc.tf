# VPC
resource "aws_vpc" "agriops" {
  cidr_block           = "10.0.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = {
    Name = "agriops-vpc"
  }
}

# Internet Gateway
resource "aws_internet_gateway" "agriops" {
  vpc_id = aws_vpc.agriops.id

  tags = {
    Name = "agriops-igw"
  }
}

# Public subnets
resource "aws_subnet" "public" {
  count                   = 2
  vpc_id                  = aws_vpc.agriops.id
  cidr_block              = ["10.0.1.0/24", "10.0.2.0/24"][count.index]
  availability_zone       = ["ap-southeast-2a", "ap-southeast-2b"][count.index]
  map_public_ip_on_launch = true

  tags = {
    Name                                = "agriops-public-${count.index + 1}"
    "kubernetes.io/role/elb"            = "1"
    "kubernetes.io/cluster/agriops-eks" = "shared"
  }
}

# Private subnets
resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.agriops.id
  cidr_block        = ["10.0.11.0/24", "10.0.12.0/24"][count.index]
  availability_zone = ["ap-southeast-2a", "ap-southeast-2b"][count.index]

  tags = {
    Name                                = "agriops-private-${count.index + 1}"
    "kubernetes.io/role/internal-elb"   = "1"
    "kubernetes.io/cluster/agriops-eks" = "shared"
  }
}

# Public route table
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.agriops.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.agriops.id
  }

  tags = {
    Name = "agriops-public-rt"
  }
}

resource "aws_route_table_association" "public" {
  count          = 2
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}
