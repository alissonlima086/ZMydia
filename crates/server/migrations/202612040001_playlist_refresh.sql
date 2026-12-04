ALTER TABLE download_playlists ADD COLUMN is_refresh INTEGER NOT NULL DEFAULT 0
    CHECK (is_refresh IN (0, 1));

CREATE INDEX download_playlists_local_owner_idx
    ON download_playlists(local_playlist_id, owner_key, created_at);
