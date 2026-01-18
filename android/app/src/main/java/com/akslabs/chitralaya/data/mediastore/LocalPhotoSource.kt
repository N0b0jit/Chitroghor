package com.akslabs.cloudgallery.data.mediastore

import android.content.ContentResolver
import android.content.Context
import android.provider.MediaStore
import androidx.paging.PagingSource
import androidx.paging.PagingState
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class LocalPhotoSource(context: Context) : PagingSource<Int, LocalUiPhoto>() {

    private val contentResolver: ContentResolver = context.contentResolver
    override suspend fun load(params: LoadParams<Int>): LoadResult<Int, LocalUiPhoto> {
        val page = params.key ?: 1
        val pageSize = params.loadSize
        val limit = pageSize
        val offset = (page - 1) * pageSize
        val pagePhotoList = mutableListOf<LocalUiPhoto>()

        // Use MediaStore.Files to query both Images and Videos
        val collection = MediaStore.Files.getContentUri(MediaStore.VOLUME_EXTERNAL)
        
        val projection = arrayOf(
            MediaStore.Files.FileColumns._ID,
            MediaStore.Files.FileColumns.DATE_MODIFIED,
            MediaStore.Files.FileColumns.MIME_TYPE,
            MediaStore.Files.FileColumns.SIZE,
            MediaStore.Files.FileColumns.DATE_TAKEN,
            MediaStore.Files.FileColumns.DATE_ADDED,
            MediaStore.Files.FileColumns.MEDIA_TYPE,
            MediaStore.Files.FileColumns.DURATION
        )

        val selection = "${MediaStore.Files.FileColumns.MEDIA_TYPE} = ? OR ${MediaStore.Files.FileColumns.MEDIA_TYPE} = ?"
        val selectionArgs = arrayOf(
            MediaStore.Files.FileColumns.MEDIA_TYPE_IMAGE.toString(),
            MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO.toString()
        )

        val bundle = android.os.Bundle().apply {
            putString(ContentResolver.QUERY_ARG_SQL_SELECTION, selection)
            putStringArray(ContentResolver.QUERY_ARG_SQL_SELECTION_ARGS, selectionArgs)
            putString(ContentResolver.QUERY_ARG_SQL_SORT_ORDER, "${MediaStore.Files.FileColumns.DATE_MODIFIED} DESC")
            putStringArray(ContentResolver.QUERY_ARG_SORT_COLUMNS, arrayOf(MediaStore.Files.FileColumns.DATE_MODIFIED))
            putInt(ContentResolver.QUERY_ARG_OFFSET, offset)
            putInt(ContentResolver.QUERY_ARG_LIMIT, limit)
        }

        return try {
            withContext(Dispatchers.IO) {
                val cursor = contentResolver.query(
                    collection,
                    projection,
                    bundle,
                    null
                )
                cursor?.use { _ ->
                    val idIdx = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns._ID)
                    val mimeIdx = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.MIME_TYPE)
                    val sizeIdx = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.SIZE)
                    val takenIdx = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.DATE_TAKEN)
                    val addedIdx = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.DATE_ADDED)
                    val modIdx = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.DATE_MODIFIED)
                    val mediaTypeIdx = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.MEDIA_TYPE)
                    val durationIdx = cursor.getColumnIndexOrThrow(MediaStore.Files.FileColumns.DURATION)

                    val tempPhotos = mutableListOf<LocalUiPhoto>()
                    val localIds = mutableListOf<String>()

                    while (cursor.moveToNext()) {
                        try {
                            val id = cursor.getLong(idIdx).toString()
                            val mime = cursor.getString(mimeIdx) ?: "application/octet-stream"
                            val size = runCatching { cursor.getLong(sizeIdx) }.getOrDefault(0L)
                            val dateTaken = runCatching { cursor.getLong(takenIdx) }.getOrDefault(0L)
                            val dateAdded = runCatching { cursor.getLong(addedIdx) }.getOrDefault(0L) * 1000L
                            val dateModified = runCatching { cursor.getLong(modIdx) }.getOrDefault(0L) * 1000L
                            val mediaType = cursor.getInt(mediaTypeIdx)
                            val duration = runCatching { cursor.getLong(durationIdx) }.getOrDefault(0L)

                            val ts = when {
                                dateTaken > 0L -> dateTaken
                                dateModified > 0L -> dateModified
                                dateAdded > 0L -> dateAdded
                                else -> 0L
                            }
                            
                            val isVideo = mediaType == MediaStore.Files.FileColumns.MEDIA_TYPE_VIDEO
                            
                            // Reconstruct URI based on media type (though Files URI works, standard implementation often uses specific content URIs)
                            // But usually ContentUris.withAppendedId(collection, id) works.
                            // To be safe and compatible with other apps/pickers, we often prefer specific URIs.
                            val contentUri = if (isVideo) {
                                MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
                            } else {
                                MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
                            }
                            val uri = android.content.ContentUris.withAppendedId(contentUri, id.toLong())
                            
                            tempPhotos.add(LocalUiPhoto(id, uri.toString(), mime, ts, size, null, duration, isVideo))
                            localIds.add(id)
                        } catch (e: Exception) {
                            e.printStackTrace()
                        }
                    }

                    // Batch query remote status
                    if (localIds.isNotEmpty()) {
                        val remotePhotos = com.akslabs.cloudgallery.data.localdb.DbHolder.database.photoDao().getRemoteIdsForLocals(localIds)
                        val remoteIdMap = remotePhotos.associate { it.localId to it.remoteId }
                        
                        tempPhotos.forEach { photo ->
                            val remoteId = remoteIdMap[photo.localId]
                            pagePhotoList.add(photo.copy(remoteId = remoteId))
                        }
                    }
                }
            }
            val nextKey = if (pagePhotoList.size < pageSize) null else page + 1
            LoadResult.Page(pagePhotoList, null, nextKey)
        } catch (e: Exception) {
            LoadResult.Error(e)
        }
    }

    override fun getRefreshKey(state: PagingState<Int, LocalUiPhoto>): Int? {
        val anchor = state.anchorPosition ?: return null
        val closest = state.closestPageToPosition(anchor)
        return closest?.prevKey?.plus(1) ?: closest?.nextKey?.minus(1)
    }
}