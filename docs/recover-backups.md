# Recover backups from a previous installation

Keep the previous data until you have verified the new copies. Run these steps on the GM’s computer. You only need Docker for the one-time export if you used the original container volume.

1. Pause transfers and backups. For an existing workspace, look for `backups/` beside its old `config.json`. If it contains the archives, copy that directory to private storage and skip to step 3.
2. For a container volume, find the previous container with `docker ps -a` and stop it. Copy its backups to a new private directory. Substitute its name or ID for `OLD_CONTAINER`. A stopped container still supports copying.

   ```sh
   umask 077
   recovery=$(mktemp -d "$HOME/concordium-recovery.XXXXXXXX")
   docker cp OLD_CONTAINER:/app/backups/. "$recovery/"
   ```

   If only the volume remains, find the correct project volume with `docker volume ls` and export it using Docker Desktop’s Volumes view. Keep the original volume and a separate recovery copy. Do not remove volumes when stopping the old service.
3. Start the native server once and note the development profile it prints. Stop it. Copy the trusted ZIPs into the corresponding `backups/<campaign>/` subdirectories of that profile. Keep them outside the campaign workspace and restrict access to your account. Keep both copies if names conflict.
4. Configure the matching campaign and storage provider. Start the server and use `asset_backup` with `list` and then `verify` for each imported archive. Check omissions and dependencies. Keep a private off-machine copy. World backups remain separate in Foundry Setup.

Old settings are left in place. Use a fresh profile and deliberately select the campaign folder and any storage credentials you want to carry forward.
