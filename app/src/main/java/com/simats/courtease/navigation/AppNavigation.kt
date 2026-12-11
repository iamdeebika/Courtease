package com.simats.courtease.navigation

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.simats.courtease.data.CaseOps
import com.simats.courtease.data.Session
import com.simats.courtease.data.Store
import com.simats.courtease.model.AccountStatus
import com.simats.courtease.model.Role
import com.simats.courtease.model.User
import com.simats.courtease.ui.screens.AccountRequestsScreen
import com.simats.courtease.ui.screens.AllocationScreen
import com.simats.courtease.ui.screens.AnalysisScreen
import com.simats.courtease.ui.screens.AuditLogScreen
import com.simats.courtease.ui.screens.BenchCaseScreen
import com.simats.courtease.ui.screens.CaseFormScreen
import com.simats.courtease.ui.screens.DirectoryScreen
import com.simats.courtease.ui.screens.DocumentsScreen
import com.simats.courtease.ui.screens.FilingQueueScreen
import com.simats.courtease.ui.screens.ForgotPasswordScreen
import com.simats.courtease.ui.screens.JoinCaseScreen
import com.simats.courtease.ui.screens.JudgeCasesScreen
import com.simats.courtease.ui.screens.JudgeDashboardScreen
import com.simats.courtease.ui.screens.LawSearchScreen
import com.simats.courtease.ui.screens.LawyerCaseScreen
import com.simats.courtease.ui.screens.LawyerDashboardScreen
import com.simats.courtease.ui.screens.LoginScreen
import com.simats.courtease.ui.screens.NoticesScreen
import com.simats.courtease.ui.screens.NotificationsScreen
import com.simats.courtease.ui.screens.OutcomeInsightsScreen
import com.simats.courtease.ui.screens.ProfileScreen
import com.simats.courtease.ui.screens.RegistryDashboardScreen
import com.simats.courtease.ui.screens.ReportScreen
import com.simats.courtease.ui.screens.SavedPrecedentsScreen
import com.simats.courtease.ui.screens.ScrutinyScreen
import com.simats.courtease.ui.screens.SignupScreen
import com.simats.courtease.ui.screens.SplashScreen
import com.simats.courtease.ui.screens.StatusScreen
import com.simats.courtease.ui.screens.TeamScreen
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally

object Routes {
    const val SPLASH = "splash"
    const val LOGIN = "login"
    const val SIGNUP = "signup"
    const val FORGOT = "forgot"
    const val STATUS = "status"
    const val ALERTS = "alerts"
    const val PROFILE = "profile"
    const val ANALYSIS = "analysis"
    const val LAW = "law"
    const val SAVED = "saved"
    const val OUTCOME_INSIGHTS = "outcome_insights"

    const val REGISTRY = "registry"
    const val ACCOUNTS = "accounts"
    const val DIRECTORY = "directory"
    const val QUEUE = "queue"
    const val SCRUTINY = "scrutiny"
    const val ALLOCATION = "allocation"
    const val NOTICES = "notices"
    const val AUDIT = "audit"
    const val REPORT = "report"

    const val LAWYER = "lawyer"
    const val LCASE = "lcase"
    const val LFORM = "lform"
    const val LDOCS = "ldocs"
    const val LTEAM = "lteam"
    const val LJOIN = "ljoin"

    const val JUDGE = "judge"
    const val JCASES = "jcases"
    const val JCASE = "jcase"
}

// Where a signed-in user lands.
fun homeRoute(u: User?): String = when {
    u == null -> Routes.LOGIN
    u.status != AccountStatus.APPROVED -> Routes.STATUS
    u.role == Role.REGISTRY -> Routes.REGISTRY
    u.role == Role.JUDGE -> Routes.JUDGE
    else -> Routes.LAWYER
}

private val idArg = listOf(navArgument("id") { type = NavType.IntType })

@Composable
fun AppNavigation() {
    val nav = rememberNavController()
    val context = LocalContext.current
    val back: () -> Unit = { nav.popBackStack() }
    val signOut: () -> Unit = {
        Session.logout(context)
        Store.clearForSignOut()
        nav.navigate(Routes.LOGIN) { popUpTo(0) }
    }
    val openAlerts: () -> Unit = { nav.navigate(Routes.ALERTS) }
    val openProfile: () -> Unit = { nav.navigate(Routes.PROFILE) }

    NavHost(
        navController = nav,
        startDestination = Routes.SPLASH,
        enterTransition = { slideInHorizontally(tween(320)) { it / 8 } + fadeIn(tween(320)) },
        exitTransition = { slideOutHorizontally(tween(320)) { -it / 12 } + fadeOut(tween(220)) },
        popEnterTransition = { slideInHorizontally(tween(320)) { -it / 12 } + fadeIn(tween(320)) },
        popExitTransition = { slideOutHorizontally(tween(320)) { it / 8 } + fadeOut(tween(220)) }
    ) {

        composable(Routes.SPLASH) {
            SplashScreen(onFinished = {
                nav.navigate(homeRoute(Session.user)) { popUpTo(Routes.SPLASH) { inclusive = true } }
            })
        }

        composable(Routes.LOGIN) {
            LoginScreen(
                onLoggedIn = { user ->
                    nav.navigate(homeRoute(user)) { popUpTo(Routes.LOGIN) { inclusive = true } }
                },
                onSignup = { nav.navigate(Routes.SIGNUP) },
                onForgot = { nav.navigate(Routes.FORGOT) }
            )
        }

        composable(Routes.SIGNUP) { SignupScreen(onBack = back, onDone = back) }
        composable(Routes.FORGOT) { ForgotPasswordScreen(onBack = back, onDone = back) }

        composable(Routes.STATUS) {
            StatusScreen(
                onContinue = {
                    nav.navigate(homeRoute(Session.user)) { popUpTo(Routes.STATUS) { inclusive = true } }
                },
                onReapply = { nav.navigate(Routes.SIGNUP) },
                onSignOut = signOut
            )
        }

        // ---------- common ----------
        composable(Routes.ALERTS) {
            NotificationsScreen(
                onBack = back,
                onOpen = { caseId ->
                    val u = Session.user
                    val c = Store.caseById(caseId)
                    when {
                        u == null || c == null -> {}
                        u.role == Role.REGISTRY -> nav.navigate("${Routes.SCRUTINY}/$caseId")
                        u.role == Role.JUDGE && c.judgeId == u.id -> nav.navigate("${Routes.JCASE}/$caseId")
                        u.role == Role.LAWYER && CaseOps.sideOf(c, u.id) != null ->
                            nav.navigate("${Routes.LCASE}/$caseId")
                        else -> {}
                    }
                }
            )
        }

        composable(Routes.PROFILE) { ProfileScreen(onBack = back, onSignOut = signOut) }

        // ---------- analysis, law search & saved precedents ----------
        composable("${Routes.ANALYSIS}/{id}", arguments = idArg) { entry ->
            AnalysisScreen(caseId = entry.arguments?.getInt("id") ?: 0, onBack = back)
        }
        composable("${Routes.LAW}/{id}", arguments = idArg) { entry ->
            val id = entry.arguments?.getInt("id") ?: 0
            LawSearchScreen(
                caseId = id,
                onBack = back,
                onOpenSaved = { nav.navigate("${Routes.SAVED}/$id") }
            )
        }
        composable("${Routes.SAVED}/{id}", arguments = idArg) { entry ->
            SavedPrecedentsScreen(caseId = entry.arguments?.getInt("id") ?: 0, onBack = back)
        }

        // ---------- outcome insights (lawyer-only) ----------
        composable("${Routes.OUTCOME_INSIGHTS}/{id}", arguments = idArg) { entry ->
            OutcomeInsightsScreen(caseId = entry.arguments?.getInt("id") ?: 0, onBack = back)
        }

        // ---------- registry ----------
        composable(Routes.REGISTRY) {
            RegistryDashboardScreen(
                onAccounts = { nav.navigate(Routes.ACCOUNTS) },
                onDirectory = { nav.navigate(Routes.DIRECTORY) },
                onSignOut = signOut,
                onQueue = { nav.navigate(Routes.QUEUE) },
                onAllocation = { nav.navigate(Routes.ALLOCATION) },
                onNotices = { nav.navigate(Routes.NOTICES) },
                onAudit = { nav.navigate(Routes.AUDIT) },
                onReports = { nav.navigate(Routes.REPORT) },
                onNotifications = openAlerts,
                onProfile = openProfile
            )
        }
        composable(Routes.ACCOUNTS) { AccountRequestsScreen(onBack = back) }
        composable(Routes.DIRECTORY) { DirectoryScreen(onBack = back) }
        composable(Routes.QUEUE) {
            FilingQueueScreen(onBack = back, onOpen = { id -> nav.navigate("${Routes.SCRUTINY}/$id") })
        }
        composable("${Routes.SCRUTINY}/{id}", arguments = idArg) { entry ->
            ScrutinyScreen(caseId = entry.arguments?.getInt("id") ?: 0, onBack = back)
        }
        composable(Routes.ALLOCATION) { AllocationScreen(onBack = back) }
        composable(Routes.NOTICES) { NoticesScreen(onBack = back) }
        composable(Routes.AUDIT) { AuditLogScreen(onBack = back) }
        composable(Routes.REPORT) { ReportScreen(onBack = back) }

        // ---------- lawyer ----------
        composable(Routes.LAWYER) {
            LawyerDashboardScreen(
                onOpenCase = { id -> nav.navigate("${Routes.LCASE}/$id") },
                onFileCase = { nav.navigate("${Routes.LFORM}/0") },
                onJoinCase = { nav.navigate(Routes.LJOIN) },
                onSignOut = signOut,
                onNotifications = openAlerts,
                onProfile = openProfile
            )
        }

        composable("${Routes.LCASE}/{id}", arguments = idArg) { entry ->
            val id = entry.arguments?.getInt("id") ?: 0
            LawyerCaseScreen(
                caseId = id,
                onBack = back,
                onEdit = { nav.navigate("${Routes.LFORM}/$id") },
                onDocs = { nav.navigate("${Routes.LDOCS}/$id") },
                onTeam = { nav.navigate("${Routes.LTEAM}/$id") },
                onAnalysis = { nav.navigate("${Routes.ANALYSIS}/$id") },
                onLaw = { nav.navigate("${Routes.LAW}/$id") },
                onSaved = { nav.navigate("${Routes.SAVED}/$id") },
                onOutcomeInsights = { nav.navigate("${Routes.OUTCOME_INSIGHTS}/$id") },
                onDeleted = back
            )
        }

        composable("${Routes.LFORM}/{id}", arguments = idArg) { entry ->
            val id = entry.arguments?.getInt("id") ?: 0
            CaseFormScreen(
                caseId = id,
                onBack = back,
                onSaved = { savedId ->
                    if (id == 0) {
                        nav.navigate("${Routes.LCASE}/$savedId") {
                            popUpTo("${Routes.LFORM}/0") { inclusive = true }
                        }
                    } else {
                        nav.popBackStack()
                    }
                }
            )
        }

        composable("${Routes.LDOCS}/{id}", arguments = idArg) { entry ->
            DocumentsScreen(caseId = entry.arguments?.getInt("id") ?: 0, onBack = back)
        }

        composable("${Routes.LTEAM}/{id}", arguments = idArg) { entry ->
            TeamScreen(caseId = entry.arguments?.getInt("id") ?: 0, onBack = back)
        }

        composable(Routes.LJOIN) {
            JoinCaseScreen(
                onBack = back,
                onJoined = { id ->
                    nav.navigate("${Routes.LCASE}/$id") {
                        popUpTo(Routes.LJOIN) { inclusive = true }
                    }
                }
            )
        }

        // ---------- judge ----------
        composable(Routes.JUDGE) {
            JudgeDashboardScreen(
                onOpenCase = { id -> nav.navigate("${Routes.JCASE}/$id") },
                onAllCases = { nav.navigate(Routes.JCASES) },
                onSignOut = signOut,
                onNotifications = openAlerts,
                onProfile = openProfile
            )
        }

        composable(Routes.JCASES) {
            JudgeCasesScreen(onBack = back, onOpenCase = { id -> nav.navigate("${Routes.JCASE}/$id") })
        }

        composable("${Routes.JCASE}/{id}", arguments = idArg) { entry ->
            val id = entry.arguments?.getInt("id") ?: 0
            BenchCaseScreen(
                caseId = id,
                onBack = back,
                onRecused = back,
                onAnalysis = { nav.navigate("${Routes.ANALYSIS}/$id") },
                onLaw = { nav.navigate("${Routes.LAW}/$id") },
                onSaved = { nav.navigate("${Routes.SAVED}/$id") }
            )
        }
    }
}