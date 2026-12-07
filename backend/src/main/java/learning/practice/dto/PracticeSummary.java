package learning.practice.dto;
import java.time.Instant;
import java.util.UUID;

public record PracticeSummary(UUID id, long version, Instant modified) {}
