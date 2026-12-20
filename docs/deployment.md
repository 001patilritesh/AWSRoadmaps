# Deployment

Production runs on one Ubuntu 24.04 server on AWS (us-east-1, `joaa-server`, `3.232.120.193`), which it
shares with another site (JOAA). Why: [ADR 0016](adr/0016-deploy-on-the-shared-server.md).

| What | Where |
|------|-------|
| Site | <https://roadmaps.3-232-120-193.sslip.io> (sslip.io: the name resolves to the IP, no DNS needed) |
| Code | `/opt/aws-roadmaps/current` → `/opt/aws-roadmaps/releases/<time>` (the last three are kept) |
| Virtual environments | `/opt/aws-roadmaps/venvs/<service>` |
| Settings | `/etc/aws-roadmaps/<service>.env` (root only); generated secrets in `/etc/aws-roadmaps/secrets.env` |
| JWT signing key | `/var/lib/awsr-auth/keys` |
| Databases | `roadmaps_auth` and `roadmaps` (own roles) on the server's PostgreSQL 17, next to JOAA's |
| Services | systemd units `awsr@auth`, `awsr@email`, `awsr@roadmaps`, `awsr-frontend`; ports 8101–8103 and 3100 on 127.0.0.1 |
| HTTPS | Caddy (shared): `/etc/caddy/sites/aws-roadmaps.caddy`, imported by `/etc/caddy/Caddyfile` |

Nothing of AWS Roadmaps uses JOAA's names (`joaa*`, `/opt/joaa`, `/etc/joaa`), ports or databases.

## Deploy

```powershell
powershell -ExecutionPolicy Bypass -File scripts\deploy.ps1
```

This releases the **committed** `HEAD` (`-Ref <branch|sha>` for another one), never uncommitted files, so
commit and run `scripts\check.ps1` first. Add `-Setup` the first time, after a change in `deploy/` (other
than `release.sh`) or to the SMTP settings in `services\email\.env`. **`-Setup` rewrites
`/etc/aws-roadmaps/<service>.env`**: lasting changes belong in `deploy/setup.sh`.

SSH only accepts connections from the addresses allowed in the `joaa-server-sg` security group: when your
public address changes, add it there (port 22, `/32`).

## The shared Caddyfile

`setup.sh` adds one line, `import /etc/caddy/sites/*.caddy`, to `/etc/caddy/Caddyfile`. JOAA's own
`deploy.ps1 -Setup` rewrites that file from its template; until its template has the same line, run
`scripts\deploy.ps1 -Setup` here again afterwards, or AWS Roadmaps stops being served.

## On the server

```bash
systemctl status 'awsr*'                  # what is running
journalctl -u awsr@auth -f                # logs of one service
sudo systemctl restart awsr@auth          # after editing its settings
sudo -u postgres psql roadmaps            # the progress database
```
