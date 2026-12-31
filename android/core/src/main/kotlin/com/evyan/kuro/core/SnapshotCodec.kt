package com.evyan.kuro.core

import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json

object SnapshotCodec {
    val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        explicitNulls = false
    }

    fun encode(snapshot: TimetableSnapshot): String = json.encodeToString(snapshot)

    fun decodeTimetable(value: String): TimetableSnapshot {
        val snapshot = json.decodeFromString<TimetableSnapshot>(value)
        if (snapshot.modelSchemaVersion != 1) {
            throw SerializationException("Unsupported timetable schema version")
        }
        return snapshot
    }

    fun encode(snapshot: HomeworkSnapshot): String = json.encodeToString(snapshot)

    fun decodeHomework(value: String): HomeworkSnapshot {
        val snapshot = json.decodeFromString<HomeworkSnapshot>(value)
        if (snapshot.modelSchemaVersion != 1) {
            throw SerializationException("Unsupported homework schema version")
        }
        return snapshot
    }

    fun encode(snapshot: GradeSnapshot): String = json.encodeToString(snapshot)

    fun decodeGrades(value: String): GradeSnapshot {
        val snapshot = json.decodeFromString<GradeSnapshot>(value)
        if (snapshot.modelSchemaVersion != 1) {
            throw SerializationException("Unsupported grades schema version")
        }
        return snapshot
    }
}
