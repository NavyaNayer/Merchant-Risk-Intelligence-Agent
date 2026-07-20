import {
  Globe,
  ShieldCheck,
  ShieldAlert,
  Building2,
  Briefcase,
  CalendarClock,
} from "lucide-react";
import { MerchantReport } from "@/lib/types";

interface ReportHeaderProps {
  report: MerchantReport;
}

function getRiskMeta(score: number) {
  if (score >= 76)
    return {
      label: "Critical Risk",
      color:
        "bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400",
      Icon: ShieldAlert,
    };

  if (score >= 51)
    return {
      label: "High Risk",
      color:
        "bg-orange-500/10 text-orange-600 border-orange-500/20 dark:text-orange-400",
      Icon: ShieldAlert,
    };

  if (score >= 26)
    return {
      label: "Medium Risk",
      color:
        "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400",
      Icon: ShieldAlert,
    };

  return {
    label: "Low Risk",
    color:
      "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400",
    Icon: ShieldCheck,
  };
}

export default function ReportHeader({
  report,
}: ReportHeaderProps) {
  const confidence = Math.round(report.confidence * 100);

  const confidenceColor =
    confidence >= 90
      ? "text-green-500"
      : confidence >= 70
      ? "text-yellow-500"
      : "text-orange-500";

  const risk = getRiskMeta(report.riskScore);
  const RiskIcon = risk.Icon;

  return (
    <header className="border-b border-border bg-card/60 backdrop-blur">
      <div className="max-w-7xl mx-auto px-6 py-8">

        {/* Top */}
        <div className="flex flex-col lg:flex-row lg:justify-between lg:items-start gap-8">

          {/* Left */}
          <div className="space-y-3 flex-1">

            <div>
              <h1 className="text-4xl font-bold tracking-tight">
                {report.merchantName}
              </h1>

              <a
                href={report.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors break-all mt-2"
              >
                <Globe className="w-4 h-4" />
                {report.website}
              </a>
            </div>

            <p className="text-muted-foreground leading-relaxed max-w-3xl">
              {report.description}
            </p>

            {/* KPI Chips */}

            <div className="flex flex-wrap gap-3 pt-2">

              <div className="rounded-full border px-4 py-2 flex items-center gap-2 bg-background">
                <Building2 className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm">
                  {report.industry}
                </span>
              </div>

              <div className="rounded-full border px-4 py-2 flex items-center gap-2 bg-background">
                <Briefcase className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm">
                  {report.businessModel}
                </span>
              </div>

              <div
                className={`rounded-full border px-4 py-2 flex items-center gap-2 ${risk.color}`}
              >
                <RiskIcon className="w-4 h-4" />
                <span className="text-sm font-semibold">
                  {risk.label}
                </span>
              </div>

              <div className="rounded-full border px-4 py-2 flex items-center gap-2 bg-background">
                <ShieldCheck className="w-4 h-4 text-green-500" />
                <span className="text-sm">
                  Verified Website
                </span>
              </div>
            </div>
          </div>

          {/* Right Summary */}
          <div className="lg:w-72 border rounded-xl p-5 bg-background space-y-5">

            <div>

              <div className="flex justify-between mb-2">
                <span className="text-sm text-muted-foreground">
                  Confidence
                </span>

                <span
                  className={`font-semibold ${confidenceColor}`}
                >
                  {confidence}%
                </span>
              </div>

              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary transition-all"
                  style={{
                    width: `${confidence}%`,
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">

              <div>
                <p className="text-muted-foreground">
                  Risk Score
                </p>

                <p className="font-bold text-xl">
                  {report.riskScore}/100
                </p>
              </div>

              <div>
                <p className="text-muted-foreground">
                  Evidence
                </p>

                <p className="font-bold text-xl">
                  {report.evidence.length}
                </p>
              </div>

              <div>
                <p className="text-muted-foreground">
                  Risk Flags
                </p>

                <p className="font-bold text-xl">
                  {report.riskFlags.length}
                </p>
              </div>

              <div>
                <p className="text-muted-foreground">
                  Recommendations
                </p>

                <p className="font-bold text-xl">
                  {report.recommendations.length}
                </p>
              </div>
            </div>

            <div className="border-t pt-4 flex items-start gap-2 text-xs text-muted-foreground">
              <CalendarClock className="w-4 h-4 mt-0.5 shrink-0" />

              <span>
                Analysis completed on{" "}
                {new Date(
                  report.analysisDate
                ).toLocaleString()}
              </span>
            </div>

          </div>
        </div>
      </div>
    </header>
  );
}