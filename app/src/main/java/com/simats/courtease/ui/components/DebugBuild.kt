package com.simats.courtease.ui.components

import android.content.Context
import android.content.pm.ApplicationInfo

// True in a debug build. Developer tools are shown only then.
fun isDebugBuild(context: Context): Boolean =
    (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
