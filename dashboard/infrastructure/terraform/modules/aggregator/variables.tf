variable "name_prefix" {
  description = "Resource name prefix; PROJECT_PLAN.md fixes this to 'dram-soc'."
  type        = string
  default     = "dram-soc"
}

variable "honeypot_table_name" {
  description = "DynamoDB table name (output of the dynamodb module)."
  type        = string
}

variable "honeypot_table_arn" {
  description = "DynamoDB table ARN."
  type        = string
}

variable "honeypot_stream_arn" {
  description = "DynamoDB Streams ARN (NEW_IMAGE)."
  type        = string
}

variable "aggregator_zip_path" {
  description = "Path to the packaged aggregator Lambda .zip."
  type        = string
}

variable "live_refresh_enabled" {
  description = "Run the every-minute rank rebuild and the 5-minute today summary. Turn off while no honeypot data arrives: with nothing new to count, the rank rebuild still issues ~1,300 DynamoDB queries a minute (~$3.70/month in on-demand reads) to recompute zeros. The daily summary and the stream path are unaffected."
  type        = bool
  default     = true
}

variable "tags" {
  description = "Tags applied to all created resources."
  type        = map(string)
  default     = {}
}
