
import { jsPDF } from "jspdf";
import { Client, RegulationUpdate, AnalysisResult, ServiceLevel } from "../types";

export const generateClientPDF = (
  client: Client, 
  regulation: RegulationUpdate, 
  analysis: AnalysisResult,
  customProposal?: string
): Blob => {
  const doc = new jsPDF();
  const lineHeight = 7;
  let y = 20;

  // Header
  doc.setFontSize(18);
  doc.setTextColor(41, 128, 185); // Blue
  doc.text("TERRAT AUDIT SENTINELLE", 105, y, { align: "center" });
  y += 10;
  
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text("Rapport de Conformité Réglementaire", 105, y, { align: "center" });
  y += 20;

  // Client Info
  doc.setDrawColor(200);
  doc.line(20, y, 190, y);
  y += 10;
  
  doc.setFontSize(12);
  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.text(`Client : ${client.name}`, 20, y);
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Niveau de Service : ${client.serviceLevel}`, 20, y);
  doc.text(`Date du rapport : ${new Date().toLocaleDateString('fr-FR')}`, 140, y);
  y += 15;

  // Regulation Details
  doc.setFillColor(240, 240, 240);
  doc.rect(15, y - 5, 180, 35, 'F');
  
  doc.setFont("helvetica", "bold");
  doc.text("DÉTAILS DE LA RÉGLEMENTATION", 20, y);
  y += 8;
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Source : ${regulation.source}`, 20, y);
  doc.text(`Référence : ${regulation.reference || regulation.id}`, 100, y);
  y += 6;
  doc.text(`Date de publication : ${regulation.date}`, 20, y);
  y += 6;
  
  doc.setFont("helvetica", "bold");
  doc.text("Titre :", 20, y);
  doc.setFont("helvetica", "normal");
  
  // Wrap title text
  const titleLines = doc.splitTextToSize(regulation.title, 160);
  doc.text(titleLines, 35, y);
  y += (titleLines.length * 5) + 10;

  // Analysis Section
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("ANALYSE D'IMPACT", 20, y);
  y += 8;

  // Impact Level Badge
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  let badgeColor = [100, 100, 100]; // Grey
  if (analysis.impactLevel === 'Critique') badgeColor = [220, 53, 69]; // Red
  if (analysis.impactLevel === 'Élevé') badgeColor = [255, 140, 0]; // Orange
  if (analysis.impactLevel === 'Moyen') badgeColor = [255, 193, 7]; // Yellow
  if (analysis.impactLevel === 'Faible') badgeColor = [40, 167, 69]; // Green

  doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
  // Fix: roundedRect requires (x, y, w, h, rx, ry, style)
  doc.roundedRect(20, y - 5, 40, 7, 2, 2, 'F');
  doc.text(analysis.impactLevel, 25, y);
  doc.setTextColor(0); // Reset to black
  y += 15;

  // Summary
  doc.setFont("helvetica", "bold");
  doc.text("Résumé de l'impact :", 20, y);
  y += 6;
  doc.setFont("helvetica", "normal");
  const summaryLines = doc.splitTextToSize(analysis.impactDetailed || analysis.summary, 170);
  doc.text(summaryLines, 20, y);
  y += (summaryLines.length * 5) + 10;

  // Level 3 Specifics
  if (client.serviceLevel === ServiceLevel.LEVEL_3) {
    y += 5;
    doc.setDrawColor(106, 90, 205); // Purple border
    doc.setLineWidth(0.5);
    doc.line(20, y, 190, y);
    y += 10;

    doc.setTextColor(106, 90, 205);
    doc.setFont("helvetica", "bold");
    doc.text("PROPOSITION DE MISE À JOUR (Niveau 3)", 20, y);
    y += 8;
    
    doc.setTextColor(0);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Le texte ci-dessous est prêt à être inséré dans vos manuels :", 20, y);
    y += 8;

    const proposalText = customProposal || analysis.manualUpdateProposal || "Aucune proposition spécifique générée.";
    const proposalLines = doc.splitTextToSize(proposalText, 170);
    
    // Grey box for code/manual text
    doc.setFillColor(245, 245, 250);
    doc.rect(20, y - 5, 170, (proposalLines.length * 5) + 10, 'F');
    
    doc.setFont("courier", "normal");
    doc.text(proposalLines, 25, y);
    y += (proposalLines.length * 5) + 20;
  }

  // Footer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.setTextColor(150);
  doc.text("Ce document a été généré automatiquement par le système Terrat Audit Sentinelle.", 105, pageHeight - 10, { align: "center" });
  doc.text(`Réf Doc: CONF-${regulation.id}-${client.id.substring(0,4)}`, 20, pageHeight - 10);

  return doc.output('blob');
};

export const generateClientPortfolioPDF = (clients: Client[]): Blob => {
  const doc = new jsPDF();
  let y = 20;

  // Header
  doc.setFontSize(18);
  doc.setTextColor(41, 128, 185);
  doc.text("PORTEFEUILLE CLIENTS - TERRAT AUDIT", 105, y, { align: "center" });
  y += 10;
  
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`État du portefeuille au : ${new Date().toLocaleDateString('fr-FR')}`, 105, y, { align: "center" });
  y += 20;

  // Table Header
  doc.setFillColor(230, 230, 230);
  doc.rect(10, y, 190, 8, 'F');
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0);
  doc.setFontSize(9);
  doc.text("Client", 12, y + 5);
  doc.text("Niveau Service", 70, y + 5);
  doc.text("Réglementations (Tags)", 110, y + 5);
  doc.text("Email Contact", 160, y + 5);
  y += 8;

  // Rows
  doc.setFont("helvetica", "normal");
  clients.forEach((client, index) => {
    // Background color for alternate rows
    if (index % 2 === 1) {
      doc.setFillColor(245, 245, 245);
      doc.rect(10, y, 190, 10, 'F');
    }

    doc.text(client.name, 12, y + 6);
    
    // Truncate Service Level
    const levelShort = client.serviceLevel.split(':')[0];
    doc.text(levelShort, 70, y + 6);

    // Tags
    const tags = client.tags?.join(', ') || '-';
    const tagsLines = doc.splitTextToSize(tags, 45);
    doc.text(tagsLines, 110, y + 6);

    doc.text(client.contactEmail, 160, y + 6);

    y += 10;
    
    // Add new page if close to bottom
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
  });

  return doc.output('blob');
};
