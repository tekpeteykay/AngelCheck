-- Let the media library hold the homepage film (MP4/WebM, up to 50 MB, the free-plan maximum)
-- and its captions file, as well as images.
update storage.buckets set file_size_limit = 52428800, allowed_mime_types = null where id = 'media';
