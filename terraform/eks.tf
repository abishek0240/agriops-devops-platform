# EKS Cluster
resource "aws_eks_cluster" "agriops" {
  name     = "agriops-eks"
  role_arn = aws_iam_role.eks_cluster.arn
  version  = "1.35"
  access_config {
    authentication_mode = "API"
  }

  vpc_config {
    subnet_ids = concat(
      aws_subnet.public[*].id,
      aws_subnet.private[*].id
    )

    endpoint_private_access = true
    endpoint_public_access  = true
    public_access_cidrs     = ["3.27.109.51/32"]
  }

  depends_on = [
    aws_iam_role_policy_attachment.eks_cluster_policy
  ]

  tags = {
    Name = "agriops-eks"
  }
}

# EKS Managed Worker Node Group
resource "aws_eks_node_group" "agriops" {
  cluster_name    = aws_eks_cluster.agriops.name
  node_group_name = "agriops-workers"
  node_role_arn   = aws_iam_role.eks_node.arn
  subnet_ids      = aws_subnet.public[*].id

  instance_types = ["t3.small"]
  capacity_type  = "ON_DEMAND"

  scaling_config {
    desired_size = 1
    min_size     = 1
    max_size     = 1
  }
  depends_on = [
    aws_iam_role_policy_attachment.eks_node_worker,
    aws_iam_role_policy_attachment.eks_node_ecr,
    aws_iam_role_policy_attachment.eks_node_cni
  ]

  tags = {
    Name = "agriops-worker"
  }
}
# Allow Jenkins IAM role to access Kubernetes
resource "aws_eks_access_entry" "jenkins" {
  cluster_name  = aws_eks_cluster.agriops.name
  principal_arn = "arn:aws:iam::781367205827:role/AgriOps-Jenkins-EC2-Role"
  type          = "STANDARD"
}

# Give Jenkins Kubernetes administrator access
resource "aws_eks_access_policy_association" "jenkins_admin" {
  cluster_name  = aws_eks_cluster.agriops.name
  principal_arn = aws_eks_access_entry.jenkins.principal_arn
  policy_arn    = "arn:aws:eks::aws:cluster-access-policy/AmazonEKSClusterAdminPolicy"

  access_scope {
    type = "cluster"
  }
}
