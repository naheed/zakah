#!/usr/bin/env bash
# Build the MCP server image and deploy it to Cloud Run.
# Needs docker and a signed-in gcloud; Google Cloud Shell has both.
# Override any setting from the environment, e.g. SERVICE=zakatflow-mcp-test ./deploy.sh
# The production service only takes the production branch. See docs/architecture/MCP_RELEASES.md.
set -euo pipefail

PROJECT="${PROJECT:-zakatflow-app}"
REGION="${REGION:-europe-west1}"
SERVICE="${SERVICE:-zakah-git}"
REPOSITORY="${REPOSITORY:-zakatflow}"

# Read access to the public metal price table. This is the publishable key the web app ships.
SUPABASE_URL="${SUPABASE_URL:-https://pcwdpsoheoiiavkeyeyx.supabase.co}"
SUPABASE_ANON_KEY="${SUPABASE_ANON_KEY:-eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBjd2Rwc29oZW9paWF2a2V5ZXl4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY4NTc4NTksImV4cCI6MjA4MjQzMzg1OX0.rynCiAyR1LCfUzp2ytXPSAmpVm5AsSi0ta_1Y03uru4}"

cd "$(dirname "$0")/../.."

if [[ "$SERVICE" == zakah-git ]]; then
    git fetch --quiet origin production
    if [[ "$(git rev-parse HEAD)" != "$(git rev-parse FETCH_HEAD)" ]]; then
        echo "This checkout is not the production branch, so it can't go to $SERVICE." >&2
        echo "To try it out, run: SERVICE=zakatflow-mcp-test $0" >&2
        exit 1
    fi
    if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
        echo "Commit or undo your changes before deploying to $SERVICE." >&2
        exit 1
    fi
fi

REGISTRY="$REGION-docker.pkg.dev"
IMAGE="$REGISTRY/$PROJECT/$REPOSITORY/mcp-server:$(git rev-parse --short HEAD)"

gcloud services enable run.googleapis.com artifactregistry.googleapis.com --project "$PROJECT"

# delete_my_data does not verify who is asking, so it must not reach real data.
# See "Docker & Cloud Run Deployment" in docs/architecture/MCP_SERVER.md.
CURRENT="$(gcloud run services list --project "$PROJECT" --region "$REGION" \
    --filter "metadata.name=$SERVICE" --format json)"
if grep -q MCP_GATEWAY_SECRET <<<"$CURRENT"; then
    echo "MCP_GATEWAY_SECRET is set on $SERVICE. Remove it before deploying publicly." >&2
    exit 1
fi

if ! gcloud artifacts repositories describe "$REPOSITORY" \
    --project "$PROJECT" --location "$REGION" >/dev/null 2>&1; then
    gcloud artifacts repositories create "$REPOSITORY" \
        --project "$PROJECT" --location "$REGION" --repository-format docker
fi
gcloud auth configure-docker "$REGISTRY" --quiet

docker build --platform linux/amd64 -t "$IMAGE" -f apps/mcp-server/Dockerfile .
docker push "$IMAGE"

# One instance, because calculation sessions are held in memory.
gcloud run deploy "$SERVICE" --image "$IMAGE" \
    --project "$PROJECT" --region "$REGION" \
    --port 8080 --max-instances 1 --allow-unauthenticated \
    --update-env-vars "CLIENT_URL=https://zakatflow.org,SUPABASE_URL=$SUPABASE_URL,SUPABASE_ANON_KEY=$SUPABASE_ANON_KEY"

URL="$(gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format 'value(status.url)')"
curl -fsS "$URL/health"
echo
echo "MCP endpoint: $URL/mcp"
