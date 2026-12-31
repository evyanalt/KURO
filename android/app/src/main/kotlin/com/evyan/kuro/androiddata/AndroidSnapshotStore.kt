package com.evyan.kuro.androiddata

import android.content.Context
import android.util.Log
import com.evyan.kuro.core.HomeworkSnapshot
import com.evyan.kuro.core.GradeSnapshot
import com.evyan.kuro.core.SnapshotCodec
import com.evyan.kuro.core.TimetableSnapshot
import kotlinx.serialization.SerializationException

class AndroidSnapshotStore(context: Context) {
    private val preferences = context.getSharedPreferences("kuro_schedule_cache", Context.MODE_PRIVATE)

    fun readTimetable(accountId: String): TimetableSnapshot? =
        readSnapshot("timetable:$accountId", SnapshotCodec::decodeTimetable)

    fun writeTimetable(snapshot: TimetableSnapshot) {
        check(
            preferences.edit()
                .putString("timetable:${snapshot.accountId}", SnapshotCodec.encode(snapshot))
                .commit(),
        ) { "Unable to persist the timetable cache." }
    }

    fun readHomework(accountId: String): HomeworkSnapshot? =
        readSnapshot("homework:$accountId", SnapshotCodec::decodeHomework)

    fun writeHomework(snapshot: HomeworkSnapshot) {
        check(
            preferences.edit()
                .putString("homework:${snapshot.accountId}", SnapshotCodec.encode(snapshot))
                .commit(),
        ) { "Unable to persist the homework cache." }
    }

    fun readGrades(accountId: String): GradeSnapshot? =
        readSnapshot("grades:$accountId", SnapshotCodec::decodeGrades)

    fun writeGrades(snapshot: GradeSnapshot) {
        check(
            preferences.edit()
                .putString("grades:${snapshot.accountId}", SnapshotCodec.encode(snapshot))
                .commit(),
        ) { "Unable to persist the grades cache." }
    }

    fun clearAccount(accountId: String) {
        check(
            preferences.edit()
                .remove("timetable:$accountId")
                .remove("homework:$accountId")
                .remove("grades:$accountId")
                .commit(),
        ) { "Unable to clear the account cache." }
    }

    private fun <T> readSnapshot(key: String, decode: (String) -> T): T? {
        val value = preferences.getString(key, null) ?: return null
        return try {
            decode(value)
        } catch (error: SerializationException) {
            Log.w("KURO", "Discarding unreadable cached schedule data.")
            check(preferences.edit().remove(key).commit()) {
                "Unable to remove invalid cached schedule data."
            }
            null
        }
    }
}
