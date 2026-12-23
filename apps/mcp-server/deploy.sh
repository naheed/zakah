#!/usr/bin/env bash
# Build the MCP server image and deploy it to Cloud Run.
# Needs docker and a signed-in gcloud; Google Cloud Shell has both.
# Override any setting from the environment, e.g. SERVICE=zakatflow-mcp ./deploy.sh
set -euo pipefail

PROJECT="${PROJECT:-zakatflow-app}"
REGION="${REGION:-europe-west1}"
SERVICE="${SERVICE:-zakah-git}"
REPOSITORY="${REPOSITORY:-zakatflow}"

cd "$(dirname "$0")/../.."
REGISTRY="$REGION-docker.pkg.dev"
IMAGE="$REGISTRY/$PROJECT/$REPOSITORY/mcp-server:$(git rev-parse --short HEAD)"

gcloud services enable run.googleapis.com artifactregistry.googleapis.com --project "$PROJECT"

# delete_my_data does not verify who is asking, so it must not reach real data.
# See "Cloud Run" in PRODUCT.md.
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
    --update-env-vars CLIENT_URL=https://zakatflow.org

URL="$(gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format 'value(status.url)')"
curl -fsS "$URL/health"
echo
echo "MCP endpoint: $URL/mcp"
