import type { ContentValidationIssue } from "@/lib/content-validation";
import type { WorkspaceValidationResult } from "./content-loader";

export function formatValidationIssue(issue: ContentValidationIssue): string {
  const location =
    issue.path.length === 0 ? issue.source : `${issue.source} (${issue.path.join(".")})`;

  return `${issue.severity.toUpperCase()} [${issue.code}] ${location}: ${issue.message}`;
}

export function formatValidationReport(result: WorkspaceValidationResult): string {
  const lines = [
    `Content validation mode: ${result.mode}`,
    `Discovered content modules: ${result.discoveredModuleCount}`,
  ];

  if (result.result.issues.length === 0) {
    lines.push("Content validation passed with no issues.");
  } else {
    lines.push(...result.result.issues.map(formatValidationIssue));
  }

  return lines.join("\n");
}
