package learning.practice.dto;
import java.util.UUID;
import tools.jackson.databind.JsonNode;

public record PracticeDetail(UUID id, long version, JsonNode progress) {}
