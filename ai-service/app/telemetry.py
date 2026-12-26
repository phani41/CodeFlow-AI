from chromadb.telemetry.product import ProductTelemetryClient, ProductTelemetryEvent
from overrides import override


class NoOpProductTelemetry(ProductTelemetryClient):
    """Disable Chroma product telemetry in this learner-focused local service."""

    @override
    def capture(self, event: ProductTelemetryEvent) -> None:
        return None
