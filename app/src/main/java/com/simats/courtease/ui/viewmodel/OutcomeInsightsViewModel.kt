package com.simats.courtease.ui.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.simats.courtease.data.OutcomeInsightsRepo
import com.simats.courtease.data.api.ApiResult
import com.simats.courtease.data.api.OutcomeAnalysisFullDto
import com.simats.courtease.data.api.OutcomeAnalysisSummaryItemDto
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

sealed class OutcomeInsightsUiState {
    object Loading : OutcomeInsightsUiState()
    data class Idle(val history: List<OutcomeAnalysisSummaryItemDto> = emptyList()) : OutcomeInsightsUiState()
    data class Running(val analysisId: Int, val progress: Int, val step: String) : OutcomeInsightsUiState()
    data class Completed(
        val analysis: OutcomeAnalysisFullDto,
        val history: List<OutcomeAnalysisSummaryItemDto>
    ) : OutcomeInsightsUiState()
    data class InsufficientData(
        val analysis: OutcomeAnalysisFullDto,
        val history: List<OutcomeAnalysisSummaryItemDto>
    ) : OutcomeInsightsUiState()
    data class Stale(
        val analysis: OutcomeAnalysisFullDto,
        val history: List<OutcomeAnalysisSummaryItemDto>
    ) : OutcomeInsightsUiState()
    data class ServiceNotConfigured(val message: String) : OutcomeInsightsUiState()
    data class Failed(val message: String, val history: List<OutcomeAnalysisSummaryItemDto> = emptyList()) : OutcomeInsightsUiState()
}

class OutcomeInsightsViewModel : ViewModel() {
    private val _state = MutableStateFlow<OutcomeInsightsUiState>(OutcomeInsightsUiState.Loading)
    val state: StateFlow<OutcomeInsightsUiState> = _state.asStateFlow()

    private var pollJob: Job? = null
    private var currentCaseId: Int = 0

    fun load(caseId: Int) {
        currentCaseId = caseId
        pollJob?.cancel()
        viewModelScope.launch {
            _state.value = OutcomeInsightsUiState.Loading
            val hist = when (val h = OutcomeInsightsRepo.history(caseId)) {
                is ApiResult.Ok -> h.data.items
                is ApiResult.Err -> {
                    _state.value = OutcomeInsightsUiState.Failed(h.message)
                    return@launch
                }
            }
            val active = hist.firstOrNull { it.status == "QUEUED" || it.status == "RUNNING" }
            if (active != null) {
                startPolling(active.id, active.progressPercent, active.currentStep)
                return@launch
            }
            when (val lat = OutcomeInsightsRepo.latest(caseId)) {
                is ApiResult.Ok -> {
                    val a = lat.data.analysis
                    if (a != null) {
                        _state.value = mapCompletedState(a, hist)
                    } else {
                        val failed = hist.firstOrNull { it.status == "FAILED" }
                        if (failed != null) {
                            _state.value = OutcomeInsightsUiState.Failed(
                                failed.errorMessage.ifBlank { "Previous analysis failed." },
                                hist
                            )
                        } else {
                            _state.value = OutcomeInsightsUiState.Idle(hist)
                        }
                    }
                }
                is ApiResult.Err -> {
                    if (lat.code == 404) {
                        _state.value = OutcomeInsightsUiState.Idle(hist)
                    } else {
                        _state.value = OutcomeInsightsUiState.Failed(lat.message, hist)
                    }
                }
            }
        }
    }

    fun runAnalysis(caseId: Int, selectedPrecedentIds: List<Int>? = null) {
        currentCaseId = caseId
        pollJob?.cancel()
        viewModelScope.launch {
            _state.value = OutcomeInsightsUiState.Running(0, 5, "Submitting analysis request...")
            when (val res = OutcomeInsightsRepo.start(caseId, selectedPrecedentIds)) {
                is ApiResult.Ok -> startPolling(res.data.analysisId, 5, "Queued")
                is ApiResult.Err -> {
                    if (res.code == 503) {
                        _state.value = OutcomeInsightsUiState.ServiceNotConfigured(res.message)
                    } else {
                        _state.value = OutcomeInsightsUiState.Failed(res.message)
                    }
                }
            }
        }
    }

    fun openAnalysis(analysisId: Int) {
        pollJob?.cancel()
        viewModelScope.launch {
            _state.value = OutcomeInsightsUiState.Loading
            val hist = (OutcomeInsightsRepo.history(currentCaseId) as? ApiResult.Ok)?.data?.items.orEmpty()
            when (val res = OutcomeInsightsRepo.get(analysisId)) {
                is ApiResult.Ok -> _state.value = mapCompletedState(res.data, hist)
                is ApiResult.Err -> _state.value = OutcomeInsightsUiState.Failed(res.message, hist)
            }
        }
    }

    suspend fun saveNotes(analysisId: Int, notes: String): String? {
        return when (val res = OutcomeInsightsRepo.saveNotes(analysisId, notes)) {
            is ApiResult.Ok -> {
                load(currentCaseId)
                null
            }
            is ApiResult.Err -> res.message
        }
    }

    private fun startPolling(analysisId: Int, initialProgress: Int, initialStep: String) {
        pollJob?.cancel()
        pollJob = viewModelScope.launch {
            _state.value = OutcomeInsightsUiState.Running(analysisId, initialProgress, initialStep)
            while (true) {
                delay(3000)
                when (val st = OutcomeInsightsRepo.status(analysisId)) {
                    is ApiResult.Ok -> {
                        val s = st.data
                        when (s.status) {
                            "QUEUED", "RUNNING" -> {
                                _state.value = OutcomeInsightsUiState.Running(
                                    analysisId,
                                    s.progressPercent,
                                    s.currentStep.ifBlank { s.status }
                                )
                            }
                            "COMPLETED" -> {
                                val hist = (OutcomeInsightsRepo.history(currentCaseId) as? ApiResult.Ok)?.data?.items.orEmpty()
                                when (val full = OutcomeInsightsRepo.get(analysisId)) {
                                    is ApiResult.Ok -> _state.value = mapCompletedState(full.data, hist)
                                    is ApiResult.Err -> _state.value = OutcomeInsightsUiState.Failed(full.message, hist)
                                }
                                break
                            }
                            "FAILED" -> {
                                val hist = (OutcomeInsightsRepo.history(currentCaseId) as? ApiResult.Ok)?.data?.items.orEmpty()
                                _state.value = OutcomeInsightsUiState.Failed(
                                    s.errorMessage.ifBlank { "Analysis failed." },
                                    hist
                                )
                                break
                            }
                        }
                    }
                    is ApiResult.Err -> {
                        _state.value = OutcomeInsightsUiState.Failed(st.message)
                        break
                    }
                }
            }
        }
    }

    private fun mapCompletedState(
        a: OutcomeAnalysisFullDto,
        hist: List<OutcomeAnalysisSummaryItemDto>
    ): OutcomeInsightsUiState = when {
        a.isStale -> OutcomeInsightsUiState.Stale(a, hist)
        a.band == "INSUFFICIENT_DATA" -> OutcomeInsightsUiState.InsufficientData(a, hist)
        else -> OutcomeInsightsUiState.Completed(a, hist)
    }

    override fun onCleared() {
        pollJob?.cancel()
        super.onCleared()
    }
}
