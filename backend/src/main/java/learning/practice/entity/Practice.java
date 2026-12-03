package learning.practice.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name="practice")
public class Practice {
    @Id
    @Column(columnDefinition="binary(16)")
    private UUID id;
    private long version;
    @Column(nullable=false, columnDefinition="datetime(6)")
    private Instant modified;
    @Column(nullable=false, columnDefinition="longtext")
    private String progress;

    protected Practice() {}
    public UUID id() { return id; }
    public long version() { return version; }
    public String progress() { return progress; }
    public void revise(String value) {
        progress = value;
        version++;
        modified = Instant.now();
    }
}
