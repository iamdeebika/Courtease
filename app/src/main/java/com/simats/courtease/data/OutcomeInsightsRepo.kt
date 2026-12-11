package com.simats.courtease.data

import com.simats.courtease.data.api.ApiClient
import com.simats.courtease.data.api.ApiResult
import com.simats.courtease.data.api.LatestOutcomeAnalysisDto
import com.simats.courtease.data.api.OutcomeAnalysisFullDto
import com.simats.courtease.data.api.OutcomeAnalysisHistoryDto
import com.simats.courtease.data.api.OutcomeAnalysisStatusDto
import com.simats.courtease.data.api.OutcomeNotesBody
import com.simats.courtease.data.api.OutcomeNotesUpdatedDto
import com.simats.courtease.data.api.StartOutcomeAnalysisBody
import com.simats.courtease.data.api.StartOutcomeAnalysisDto
import com.simats.courtease.data.api.safeCall
import okhttp3.ResponseBody

object OutcomeInsightsRepo {
    suspend fun start(caseId: Int, selectedPrecedentIds: List<Int>? = null): ApiResult<StartOutcomeAnalysisDto> =
        safeCall { ApiClient.api.startOutcomeAnalysis(caseId, selectedPrecedentIds?.let { StartOutcomeAnalysisBody(it) }) }

    suspend fun status(analysisId: Int): ApiResult<OutcomeAnalysisStatusDto> =
        safeCall { ApiClient.api.outcomeAnalysisStatus(analysisId) }

    suspend fun get(analysisId: Int): ApiResult<OutcomeAnalysisFullDto> =
        safeCall { ApiClient.api.outcomeAnalysis(analysisId) }

    suspend fun latest(caseId: Int): ApiResult<LatestOutcomeAnalysisDto> =
        safeCall { ApiClient.api.latestOutcomeAnalysis(caseId) }

    suspend fun history(caseId: Int): ApiResult<OutcomeAnalysisHistoryDto> =
        safeCall { ApiClient.api.listOutcomeAnalyses(caseId) }

    suspend fun saveNotes(analysisId: Int, notes: String): ApiResult<OutcomeNotesUpdatedDto> =
        safeCall { ApiClient.api.saveOutcomeNotes(analysisId, OutcomeNotesBody(notes)) }

    suspend fun downloadPdf(analysisId: Int): ApiResult<ResponseBody> =
        safeCall { ApiClient.api.outcomeAnalysisPdf(analysisId) }
}
