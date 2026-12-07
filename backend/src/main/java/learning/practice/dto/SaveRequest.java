package learning.practice.dto;
import java.util.UUID;
import tools.jackson.databind.JsonNode;

public record SaveRequest(UUID id, long version, JsonNode progress) {}
