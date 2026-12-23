# syntax=docker/dockerfile:1

# The same version as the database, because pg_dump must not be older than the server
FROM postgres:18.7-trixie
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates rclone \
 && rm -rf /var/lib/apt/lists/* \
 && install -d -o postgres -g postgres -m 700 /backups \
 && install -d -o postgres -g postgres -m 755 /metrics
COPY --chmod=755 scripts/backup.sh scripts/restore.sh deploy/backup/daily.sh /usr/local/bin/
ENV BACKUP_DIR=/backups
USER postgres
ENTRYPOINT []
CMD ["daily.sh"]
