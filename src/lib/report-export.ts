import ExcelJS from "exceljs";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { ProjectReportData } from "@/lib/reports";

function makeSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "project"
  );
}

function formatDateDisplay(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toISOString().slice(0, 10);
}

function styleHeaderRow(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFEA580C" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
  });
  row.height = 22;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function exportReportToExcel(report: ProjectReportData) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Yope CRM";
  workbook.created = new Date();

  // 1. Summary Sheet
  const summarySheet = workbook.addWorksheet("Summary");
  summarySheet.columns = [
    { header: "Metric", key: "metric", width: 28 },
    { header: "Value", key: "value", width: 42 },
  ];
  styleHeaderRow(summarySheet.getRow(1));
  summarySheet.addRows([
    { metric: "Project", value: report.project.name },
    { metric: "Period", value: report.range.label },
    { metric: "Date From", value: report.range.from },
    { metric: "Date To", value: report.range.to },
    { metric: "Timezone", value: report.timezone },
    { metric: "Total Clients in Project", value: report.summary.totalClients },
    { metric: "Follow-ups Logged (Period)", value: report.summary.totalFollowUps },
    { metric: "Clients Contacted (Period)", value: report.summary.clientsContacted },
    { metric: "New Clients Added (Period)", value: report.summary.newClientsAdded },
    { metric: "Stage Transitions (Period)", value: report.summary.stageTransitions },
    { metric: "Moved to Final Stage (Period)", value: report.summary.movedToFinalStage },
    { metric: "Currently Overdue Follow-ups", value: report.summary.overdueFollowUps },
    { metric: "Due Today Follow-ups", value: report.summary.dueTodayFollowUps },
  ]);

  // 2. Funnel Breakdown
  const funnelSheet = workbook.addWorksheet("Funnel Breakdown");
  funnelSheet.columns = [
    { header: "Stage", key: "label", width: 26 },
    { header: "Final Stage", key: "isFinal", width: 14 },
    { header: "Current Clients", key: "currentClients", width: 18 },
    { header: "Follow-ups in Period", key: "followUpsInPeriod", width: 22 },
  ];
  styleHeaderRow(funnelSheet.getRow(1));
  funnelSheet.addRows(
    report.funnelBreakdown.map((s) => ({
      label: s.label,
      isFinal: s.isFinal ? "Yes" : "No",
      currentClients: s.currentClients,
      followUpsInPeriod: s.followUpsInPeriod,
    }))
  );

  // 3. Team Activity
  const teamSheet = workbook.addWorksheet("Team Activity");
  teamSheet.columns = [
    { header: "Member", key: "name", width: 24 },
    { header: "Email", key: "email", width: 28 },
    { header: "Follow-ups Logged", key: "followUpsCount", width: 18 },
    { header: "Clients Contacted", key: "clientsContactedCount", width: 18 },
    { header: "Latest Activity", key: "latestActivityAt", width: 18 },
  ];
  styleHeaderRow(teamSheet.getRow(1));
  teamSheet.addRows(
    report.teamActivity.map((m) => ({
      name: m.name,
      email: m.email,
      followUpsCount: m.followUpsCount,
      clientsContactedCount: m.clientsContactedCount,
      latestActivityAt: formatDateDisplay(m.latestActivityAt),
    }))
  );

  // 4. Follow-up Activity Logs
  const logsSheet = workbook.addWorksheet("Follow-up Activity");
  logsSheet.columns = [
    { header: "Log Date", key: "logDate", width: 14 },
    { header: "Client", key: "clientName", width: 24 },
    { header: "Previous Stage", key: "previousStageLabel", width: 18 },
    { header: "Stage", key: "stageLabel", width: 18 },
    { header: "What's Plan", key: "whatsPlan", width: 28 },
    { header: "What Happened", key: "whatHappened", width: 40 },
    { header: "What's Next", key: "whatsNext", width: 28 },
    { header: "Next Follow-up", key: "nextFollowUpDate", width: 16 },
    { header: "Logged By", key: "loggedByName", width: 20 },
  ];
  styleHeaderRow(logsSheet.getRow(1));
  logsSheet.addRows(
    report.activityLogs.map((l) => ({
      logDate: formatDateDisplay(l.logDate),
      clientName: l.clientName,
      previousStageLabel: l.previousStageLabel || "—",
      stageLabel: l.stageLabel,
      whatsPlan: l.whatsPlan || "—",
      whatHappened: l.whatHappened || "—",
      whatsNext: l.whatsNext || "—",
      nextFollowUpDate: formatDateDisplay(l.nextFollowUpDate),
      loggedByName: l.loggedByName,
    }))
  );

  // 5. New Clients
  const clientsSheet = workbook.addWorksheet("New Clients");
  clientsSheet.columns = [
    { header: "Client Name", key: "name", width: 26 },
    { header: "Current Stage", key: "stageLabel", width: 20 },
    { header: "Created Date", key: "createdAt", width: 16 },
    { header: "Next Follow-up", key: "nextFollowUpDate", width: 16 },
  ];
  styleHeaderRow(clientsSheet.getRow(1));
  clientsSheet.addRows(
    report.newClients.map((c) => ({
      name: c.name,
      stageLabel: c.stageLabel,
      createdAt: formatDateDisplay(c.createdAt),
      nextFollowUpDate: formatDateDisplay(c.nextFollowUpDate),
    }))
  );

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const fileSlug = makeSlug(report.project.name);
  triggerDownload(
    blob,
    `${fileSlug}-activity-report-${report.range.from}-to-${report.range.to}.xlsx`
  );
}

export function exportReportToPdf(report: ProjectReportData) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Brand header
  doc.setFillColor(234, 88, 12);
  doc.rect(0, 0, pageWidth, 64, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text(`Yope CRM — ${report.project.name}`, 32, 30);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Activity Report: ${report.range.label}  |  Timezone: ${report.timezone}  |  Generated: ${new Date().toISOString().slice(0, 10)}`,
    32,
    48
  );

  const getNextY = (fallback = 84) => {
    const last = (doc as unknown as { lastAutoTable?: { finalY: number } })
      .lastAutoTable;
    return last ? last.finalY + 18 : fallback;
  };

  doc.setTextColor(28, 25, 23);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Activity Summary", 32, 84);

  autoTable(doc, {
    startY: 92,
    theme: "grid",
    headStyles: { fillColor: [234, 88, 12], textColor: 255 },
    styles: { fontSize: 9 },
    head: [
      [
        "Follow-ups Logged",
        "Clients Contacted",
        "New Clients",
        "Stage Transitions",
        "Reached Final",
        "Overdue",
        "Due Today",
      ],
    ],
    body: [
      [
        String(report.summary.totalFollowUps),
        String(report.summary.clientsContacted),
        String(report.summary.newClientsAdded),
        String(report.summary.stageTransitions),
        String(report.summary.movedToFinalStage),
        String(report.summary.overdueFollowUps),
        String(report.summary.dueTodayFollowUps),
      ],
    ],
  });

  // Funnel breakdown
  let y = getNextY();
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("Funnel Stage Breakdown", 32, y);

  autoTable(doc, {
    startY: y + 8,
    theme: "striped",
    headStyles: { fillColor: [234, 88, 12], textColor: 255 },
    styles: { fontSize: 9 },
    head: [["Stage", "Final", "Current Clients", "Follow-ups in Period"]],
    body: report.funnelBreakdown.map((s) => [
      s.label,
      s.isFinal ? "Yes" : "No",
      String(s.currentClients),
      String(s.followUpsInPeriod),
    ]),
  });

  // Team activity
  if (report.teamActivity.length > 0) {
    y = getNextY();
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Team Activity", 32, y);

    autoTable(doc, {
      startY: y + 8,
      theme: "striped",
      headStyles: { fillColor: [234, 88, 12], textColor: 255 },
      styles: { fontSize: 9 },
      head: [["Member", "Email", "Follow-ups Logged", "Clients Contacted", "Latest Activity"]],
      body: report.teamActivity.map((m) => [
        m.name,
        m.email,
        String(m.followUpsCount),
        String(m.clientsContactedCount),
        formatDateDisplay(m.latestActivityAt),
      ]),
    });
  }

  // Activity logs
  y = getNextY();
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text(`Follow-up Activity Logs (${report.activityLogs.length})`, 32, y);

  autoTable(doc, {
    startY: y + 8,
    theme: "striped",
    headStyles: { fillColor: [234, 88, 12], textColor: 255 },
    styles: { fontSize: 8, cellPadding: 4 },
    head: [
      [
        "Date",
        "Client",
        "Stage",
        "What Happened",
        "What's Next",
        "Next Follow-up",
        "Logged By",
      ],
    ],
    body:
      report.activityLogs.length > 0
        ? report.activityLogs.map((l) => [
            formatDateDisplay(l.logDate),
            l.clientName,
            l.previousStageLabel && l.previousStageLabel !== l.stageLabel
              ? `${l.previousStageLabel} -> ${l.stageLabel}`
              : l.stageLabel,
            l.whatHappened || "—",
            l.whatsNext || "—",
            formatDateDisplay(l.nextFollowUpDate),
            l.loggedByName,
          ])
        : [["—", "No follow-up activity recorded in this period", "", "", "", "", ""]],
  });

  // New clients added
  if (report.newClients.length > 0) {
    y = getNextY();
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(`New Clients Added (${report.newClients.length})`, 32, y);

    autoTable(doc, {
      startY: y + 8,
      theme: "striped",
      headStyles: { fillColor: [234, 88, 12], textColor: 255 },
      styles: { fontSize: 9 },
      head: [["Client Name", "Current Stage", "Created Date", "Next Follow-up"]],
      body: report.newClients.map((c) => [
        c.name,
        c.stageLabel,
        formatDateDisplay(c.createdAt),
        formatDateDisplay(c.nextFollowUpDate),
      ]),
    });
  }

  const fileSlug = makeSlug(report.project.name);
  doc.save(
    `${fileSlug}-activity-report-${report.range.from}-to-${report.range.to}.pdf`
  );
}
