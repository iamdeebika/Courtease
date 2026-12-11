package com.simats.courtease.ui.screens

import android.widget.Toast
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.simats.courtease.data.OutcomeInsightsRepo
import com.simats.courtease.data.ReportOps
import com.simats.courtease.data.api.ApiResult
import com.simats.courtease.data.api.OutcomeAnalysisFullDto
import com.simats.courtease.data.api.OutcomeAnalysisSummaryItemDto
import com.simats.courtease.model.Dates
import com.simats.courtease.ui.components.BodyText
import com.simats.courtease.ui.components.CourtCard
import com.simats.courtease.ui.components.CourtScaffold
import com.simats.courtease.ui.components.EmptyCard
import com.simats.courtease.ui.components.InfoBanner
import com.simats.courtease.ui.components.OutlineButton
import com.simats.courtease.ui.components.PrimaryButton
import com.simats.courtease.ui.components.ScreenHeader
import com.simats.courtease.ui.components.SectionTitle
import com.simats.courtease.ui.components.WarnBanner
import com.simats.courtease.ui.components.openLink
import com.simats.courtease.ui.theme.CE
import com.simats.courtease.ui.viewmodel.OutcomeInsightsUiState
import com.simats.courtease.ui.viewmodel.OutcomeInsightsViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

@Composable
fun OutcomeInsightsScreen(
    caseId: Int,
    onBack: () -> Unit,
    vm: OutcomeInsightsViewModel = viewModel()
) {
    val state by vm.state.collectAsState()
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    LaunchedEffect(caseId) {
        vm.load(caseId)
    }

    CourtScaffold(onBack = onBack) {
        ScreenHeader(
            eyebrow = "Predictive Legal Intelligence",
            title = "Outcome Insights",
            subtitle = "Evidence sufficiency, historical judgments & strategy"
        )
        when (val s = state) {
            is OutcomeInsightsUiState.Loading -> {
                CourtCard {
                    BodyText("Loading case outcome insights...")
                    Spacer(Modifier.height(8.dp))
                    LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                }
            }

            is OutcomeInsightsUiState.Idle -> {
                InfoBanner("Run Predictive Legal Intelligence to evaluate evidence sufficiency, cross-document inconsistencies, similar historical judgments, and next-stage readiness.")
                EmptyCard(
                    "No completed analysis yet",
                    "Upload and process your case documents first, then tap Run Analysis."
                )
                PrimaryButton("Run analysis", { vm.runAnalysis(caseId) })
            }

            is OutcomeInsightsUiState.Running -> {
                CourtCard {
                    Text(
                        "Analysing case...",
                        color = CE.Navy,
                        fontWeight = FontWeight.Bold,
                        fontSize = 17.sp
                    )
                    Spacer(Modifier.height(6.dp))
                    BodyText(s.step)
                    Spacer(Modifier.height(10.dp))
                    LinearProgressIndicator(
                        progress = { (s.progress / 100f).coerceIn(0.05f, 1f) },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(6.dp))
                    Text("${s.progress}% complete", color = CE.Teal, fontSize = 13.sp)
                }
            }

            is OutcomeInsightsUiState.ServiceNotConfigured -> {
                WarnBanner("AI Service Not Configured", s.message)
                OutlineButton("Retry", { vm.runAnalysis(caseId) }, Modifier.fillMaxWidth())
            }

            is OutcomeInsightsUiState.Failed -> {
                WarnBanner("Analysis Failed", s.message)
                PrimaryButton("Retry analysis", { vm.runAnalysis(caseId) })
                HistorySection(s.history, onSelect = { vm.openAnalysis(it) })
            }

            is OutcomeInsightsUiState.Stale -> {
                OutcomeBody(
                    analysis = s.analysis,
                    history = s.history,
                    isStale = true,
                    onRerun = { vm.runAnalysis(caseId) },
                    onOpenHistory = { vm.openAnalysis(it) },
                    onSaveNotes = { notes ->
                        scope.launch {
                            val err = vm.saveNotes(s.analysis.id, notes)
                            Toast.makeText(context, err ?: "Working notes saved", Toast.LENGTH_SHORT).show()
                        }
                    },
                    onDownloadPdf = {
                        scope.launch {
                            when (val r = OutcomeInsightsRepo.downloadPdf(s.analysis.id)) {
                                is ApiResult.Ok -> {
                                    val file = withContext(Dispatchers.IO) {
                                        val dir = File(context.cacheDir, "docs")
                                        dir.mkdirs()
                                        val f = File(dir, "outcome_insights_${s.analysis.id}.pdf")
                                        f.writeBytes(r.data.bytes())
                                        f
                                    }
                                    val err = ReportOps.view(context, file)
                                    if (err != null) Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                                }
                                is ApiResult.Err -> Toast.makeText(context, r.message, Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                )
            }

            is OutcomeInsightsUiState.InsufficientData -> {
                OutcomeBody(
                    analysis = s.analysis,
                    history = s.history,
                    isStale = false,
                    onRerun = { vm.runAnalysis(caseId) },
                    onOpenHistory = { vm.openAnalysis(it) },
                    onSaveNotes = { notes ->
                        scope.launch {
                            val err = vm.saveNotes(s.analysis.id, notes)
                            Toast.makeText(context, err ?: "Working notes saved", Toast.LENGTH_SHORT).show()
                        }
                    },
                    onDownloadPdf = {
                        scope.launch {
                            when (val r = OutcomeInsightsRepo.downloadPdf(s.analysis.id)) {
                                is ApiResult.Ok -> {
                                    val file = withContext(Dispatchers.IO) {
                                        val dir = File(context.cacheDir, "docs")
                                        dir.mkdirs()
                                        val f = File(dir, "outcome_insights_${s.analysis.id}.pdf")
                                        f.writeBytes(r.data.bytes())
                                        f
                                    }
                                    val err = ReportOps.view(context, file)
                                    if (err != null) Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                                }
                                is ApiResult.Err -> Toast.makeText(context, r.message, Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                )
            }

            is OutcomeInsightsUiState.Completed -> {
                OutcomeBody(
                    analysis = s.analysis,
                    history = s.history,
                    isStale = false,
                    onRerun = { vm.runAnalysis(caseId) },
                    onOpenHistory = { vm.openAnalysis(it) },
                    onSaveNotes = { notes ->
                        scope.launch {
                            val err = vm.saveNotes(s.analysis.id, notes)
                            Toast.makeText(context, err ?: "Working notes saved", Toast.LENGTH_SHORT).show()
                        }
                    },
                    onDownloadPdf = {
                        scope.launch {
                            when (val r = OutcomeInsightsRepo.downloadPdf(s.analysis.id)) {
                                is ApiResult.Ok -> {
                                    val file = withContext(Dispatchers.IO) {
                                        val dir = File(context.cacheDir, "docs")
                                        dir.mkdirs()
                                        val f = File(dir, "outcome_insights_${s.analysis.id}.pdf")
                                        f.writeBytes(r.data.bytes())
                                        f
                                    }
                                    val err = ReportOps.view(context, file)
                                    if (err != null) Toast.makeText(context, err, Toast.LENGTH_LONG).show()
                                }
                                is ApiResult.Err -> Toast.makeText(context, r.message, Toast.LENGTH_LONG).show()
                            }
                        }
                    }
                )
            }
        }
    }
}

@Composable
private fun OutcomeBody(
    analysis: OutcomeAnalysisFullDto,
    history: List<OutcomeAnalysisSummaryItemDto>,
    isStale: Boolean,
    onRerun: () -> Unit,
    onOpenHistory: (Int) -> Unit,
    onSaveNotes: (String) -> Unit,
    onDownloadPdf: () -> Unit
) {
    val context = LocalContext.current
    var notesDraft by remember(analysis.id) { mutableStateOf(analysis.lawyerNotes) }

    if (isStale) {
        WarnBanner(
            "Analysis may be outdated",
            "New documents were uploaded after this analysis ran. Re-run to include the latest record."
        )
    }

    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
        PrimaryButton(
            if (isStale) "Re-run analysis" else "Run new analysis",
            onRerun,
            Modifier.weight(1f)
        )
        OutlineButton("Download PDF", onDownloadPdf, Modifier.weight(1f))
    }

    // Case Strength Card
    CourtCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    if (analysis.overallScore != null) "${analysis.overallScore.toInt()} / 100" else "Insufficient Data",
                    color = CE.Navy,
                    fontSize = 26.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    "Band: ${analysis.band} · Confidence: ${analysis.confidence}",
                    color = CE.Teal,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold
                )
                Text(
                    "Side: ${if (analysis.side == "claimant") "Claimant / Plaintiff" else "Respondent / Defendant"}",
                    color = CE.Muted,
                    fontSize = 12.sp
                )
                if (analysis.completedAt > 0L) {
                    Text("Analysed: ${Dates.stamp(analysis.completedAt)}", color = CE.Muted, fontSize = 12.sp)
                }
            }
            StatusChip(analysis.readiness.replace("_", " "), bandColor(analysis.readiness))
        }
        if (analysis.caseOverview.isNotBlank()) {
            Spacer(Modifier.height(8.dp))
            BodyText(analysis.caseOverview)
        }
        if (analysis.disclaimer.isNotBlank()) {
            Spacer(Modifier.height(8.dp))
            Text(analysis.disclaimer, color = CE.Muted, fontSize = 11.sp)
        }
    }

    // Sub-scores
    if (analysis.subScores.isNotEmpty()) {
        SectionTitle("Score breakdown")
        analysis.subScores.forEach { (key, sub) ->
            CourtCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(
                        key.replace("_", " ").replaceFirstChar { it.uppercase() },
                        color = CE.Navy,
                        fontWeight = FontWeight.Bold
                    )
                    Text("${sub.score.toInt()}/100", color = CE.Teal, fontWeight = FontWeight.Bold)
                }
                Spacer(Modifier.height(4.dp))
                LinearProgressIndicator(
                    progress = { (sub.score.toFloat() / 100f).coerceIn(0f, 1f) },
                    modifier = Modifier.fillMaxWidth()
                )
                if (sub.explanation.isNotBlank()) {
                    Spacer(Modifier.height(4.dp))
                    BodyText(sub.explanation)
                }
            }
        }
    }

    // Document Analysis
    if (analysis.documentAnalyses.isNotEmpty()) {
        SectionTitle("Case document analysis")
        analysis.documentAnalyses.forEach { doc ->
            CourtCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("${doc.name} (${doc.docType})", color = CE.Navy, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    StatusChip(
                        if (doc.extractionStatus == "processed") "PROCESSED" else "NEEDS ATTENTION",
                        if (doc.extractionStatus == "processed") CE.Teal else CE.Red
                    )
                }
                if (doc.summary.isNotBlank()) {
                    Spacer(Modifier.height(4.dp))
                    BodyText(doc.summary)
                }
                if (doc.datesAndEvents.isNotEmpty()) {
                    Text("Dates/Events: ${doc.datesAndEvents.joinToString("; ")}", color = CE.Muted, fontSize = 12.sp)
                }
            }
        }
    }

    // Strengths & Weaknesses
    if (analysis.strengths.isNotEmpty() || analysis.weaknesses.isNotEmpty()) {
        SectionTitle("Strengths & weaknesses")
        if (analysis.strengths.isNotEmpty()) {
            CourtCard {
                Text("Strengths", color = CE.Teal, fontWeight = FontWeight.Bold)
                analysis.strengths.forEach { s ->
                    Text("• $s", color = CE.Navy, fontSize = 13.sp, modifier = Modifier.padding(top = 3.dp))
                }
            }
        }
        if (analysis.weaknesses.isNotEmpty()) {
            CourtCard {
                Text("Weaknesses & Risks", color = CE.Red, fontWeight = FontWeight.Bold)
                analysis.weaknesses.forEach { w ->
                    Text("• $w", color = CE.Navy, fontSize = 13.sp, modifier = Modifier.padding(top = 3.dp))
                }
            }
        }
    }

    // Possible Outcome Scenarios
    if (analysis.outcomeScenarios.isNotEmpty()) {
        SectionTitle("Possible outcome scenarios")
        analysis.outcomeScenarios.forEach { sc ->
            CourtCard {
                Text(sc.scenario, color = CE.Navy, fontWeight = FontWeight.Bold)
                if (sc.whyPossible.isNotBlank()) {
                    Spacer(Modifier.height(4.dp))
                    BodyText(sc.whyPossible)
                }
                if (sc.uncertainties.isNotEmpty()) {
                    Text("Uncertainties: ${sc.uncertainties.joinToString("; ")}", color = CE.Muted, fontSize = 12.sp)
                }
            }
        }
    }

    // Litigation Risk Assessment & Future Evidence
    val risk = analysis.riskAssessment
    if (risk != null && risk.overallRisk.isNotBlank()) {
        SectionTitle("Litigation risk assessment")
        CourtCard {
            Text("Overall Risk: ${risk.overallRisk}", color = CE.Navy, fontWeight = FontWeight.Bold)
            if (risk.proceduralRisk.isNotBlank()) {
                Spacer(Modifier.height(4.dp))
                BodyText("Procedural Risk: ${risk.proceduralRisk}")
            }
            risk.plaintiffRisks.forEach { Text("• Plaintiff risk: $it", color = CE.Muted, fontSize = 12.sp) }
            risk.defendantRisks.forEach { Text("• Defendant risk: $it", color = CE.Muted, fontSize = 12.sp) }
        }
    }

    if (analysis.futureEvidenceRecommendations.isNotEmpty()) {
        SectionTitle("Future evidence recommendations")
        analysis.futureEvidenceRecommendations.forEach { fe ->
            CourtCard {
                Text(fe.recommendedDocument, color = CE.Navy, fontWeight = FontWeight.Bold)
                Text("Trigger: ${fe.scenarioTrigger}", color = CE.Teal, fontSize = 12.sp)
                Spacer(Modifier.height(4.dp))
                BodyText(fe.legalRelevance)
            }
        }
    }

    // Evidence Checklist
    if (analysis.requirements.isNotEmpty()) {
        SectionTitle("Evidence sufficiency checklist")
        analysis.requirements.forEach { req ->
            CourtCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(req.issueTitle, color = CE.Navy, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    StatusChip(req.status.replace("_", " "), reqColor(req.status))
                }
                Text("Importance: ${req.importance.uppercase()}", color = CE.Muted, fontSize = 12.sp)
                if (req.legalBasis.isNotBlank()) {
                    Text(req.legalBasis, color = CE.Teal, fontSize = 12.sp)
                }
                Spacer(Modifier.height(4.dp))
                BodyText(req.reason)
                if (req.sourceDocumentName.isNotBlank()) {
                    val ref = listOf(req.sourceDocumentName, req.pageRef, req.paragraphRef)
                        .filter { it.isNotBlank() }
                        .joinToString(" · ")
                    Text("Source: $ref", color = CE.Teal, fontSize = 12.sp, fontWeight = FontWeight.Medium)
                }
            }
        }
    }

    // Potential Inconsistencies
    if (analysis.contradictions.isNotEmpty()) {
        SectionTitle("Potential inconsistencies")
        analysis.contradictions.forEach { con ->
            CourtCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("Potential inconsistency", color = CE.Navy, fontWeight = FontWeight.Bold)
                    StatusChip(con.severity.uppercase(), CE.Red)
                }
                Spacer(Modifier.height(4.dp))
                BodyText(con.description)
                val refs = listOfNotNull(
                    con.docAName.takeIf { it.isNotBlank() }?.let { "$it (${con.refA})" },
                    con.docBName.takeIf { it.isNotBlank() }?.let { "$it (${con.refB})" }
                ).joinToString(" vs ")
                if (refs.isNotBlank()) {
                    Text(refs, color = CE.Muted, fontSize = 12.sp)
                }
            }
        }
    }

    // Similar Precedents
    SectionTitle("Similar historical judgments")
    if (analysis.precedentStatusNote.isNotBlank()) {
        InfoBanner(analysis.precedentStatusNote)
    }
    if (analysis.precedents.isEmpty()) {
        EmptyCard("No precedents analysed", "Ensure Kanoon.dev is reachable and re-run.")
    } else {
        analysis.precedents.forEach { pr ->
            CourtCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(pr.title, color = CE.Navy, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    StatusChip(pr.outcome, CE.Teal)
                }
                Text(
                    listOf(pr.court, pr.decisionDate, pr.citation).filter { it.isNotBlank() }.joinToString(" · "),
                    color = CE.Muted,
                    fontSize = 12.sp
                )
                Text(
                    "Similarity: ${(pr.similarityScore * 100).toInt()}% (${pr.relevanceType})",
                    color = CE.Teal,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
                if (pr.similarityReason.isNotBlank()) {
                    Spacer(Modifier.height(4.dp))
                    BodyText(pr.similarityReason)
                }
                pr.decidingFactors.take(4).forEach { df ->
                    Text(
                        "• ${df.factor} [${df.paragraphRef}]",
                        color = CE.Navy,
                        fontSize = 13.sp,
                        modifier = Modifier.padding(top = 2.dp)
                    )
                }
                if (pr.url.isNotBlank()) {
                    Spacer(Modifier.height(6.dp))
                    OutlineButton("Open original source", { openLink(context, pr.url) }, Modifier.fillMaxWidth())
                }
            }
        }
    }

    // Success Patterns
    if (analysis.successPatterns.isNotEmpty()) {
        SectionTitle("Precedent success patterns")
        analysis.successPatterns.forEach { pat ->
            CourtCard {
                Text(pat.factor, color = CE.Navy, fontWeight = FontWeight.Bold)
                Text(
                    "Favourable: ${pat.presentInSuccessCount}/${pat.sampleSize} · Unfavourable: ${pat.presentInFailureCount}/${pat.sampleSize}",
                    color = CE.Teal,
                    fontSize = 12.sp
                )
                Text(
                    if (pat.presentInCurrentCase) "Present in current case" else "Gap / not yet established",
                    color = if (pat.presentInCurrentCase) CE.Teal else CE.Red,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                )
            }
        }
    }

    // Recommendations
    if (analysis.recommendations.isNotEmpty()) {
        SectionTitle("Recommended actions & opposing arguments")
        analysis.recommendations.forEach { rec ->
            CourtCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(rec.title.ifBlank { rec.recType }, color = CE.Navy, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                    StatusChip(rec.priority.uppercase(), if (rec.priority == "high") CE.Red else CE.Teal)
                }
                Text(rec.recType, color = CE.Muted, fontSize = 11.sp)
                Spacer(Modifier.height(4.dp))
                BodyText(rec.text)
            }
        }
    }

    // Lawyer Private Working Notes
    SectionTitle("Lawyer working notes")
    CourtCard {
        OutlinedTextField(
            value = notesDraft,
            onValueChange = { notesDraft = it },
            label = { Text("Private preparation notes") },
            modifier = Modifier.fillMaxWidth(),
            minLines = 3
        )
        Spacer(Modifier.height(8.dp))
        PrimaryButton("Save working notes", { onSaveNotes(notesDraft) })
    }

    HistorySection(history, onSelect = onOpenHistory)
}

@Composable
private fun HistorySection(
    history: List<OutcomeAnalysisSummaryItemDto>,
    onSelect: (Int) -> Unit
) {
    if (history.isEmpty()) return
    SectionTitle("Analysis history")
    history.take(6).forEach { item ->
        CourtCard {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Run #${item.id} · ${item.band}", color = CE.Navy, fontWeight = FontWeight.Bold)
                    Text(
                        "${item.status} · ${if (item.overallScore != null) "${item.overallScore.toInt()}/100" else "N/A"}",
                        color = CE.Muted,
                        fontSize = 12.sp
                    )
                }
                if (item.status == "COMPLETED") {
                    OutlineButton("View", { onSelect(item.id) })
                }
            }
        }
    }
}

@Composable
private fun StatusChip(label: String, color: Color) {
    Surface(
        color = color.copy(alpha = 0.14f),
        shape = androidx.compose.foundation.shape.RoundedCornerShape(8.dp)
    ) {
        Text(
            text = label,
            color = color,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
        )
    }
}

private fun reqColor(status: String): Color = when (status) {
    "SATISFIED" -> CE.Teal
    "PARTIALLY_SATISFIED" -> CE.Navy
    else -> CE.Red
}

private fun bandColor(readiness: String): Color = when (readiness) {
    "READY", "STRONG" -> CE.Teal
    "READY_WITH_GAPS", "MODERATE" -> CE.Navy
    else -> CE.Red
}
