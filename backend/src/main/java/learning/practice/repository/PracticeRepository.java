package learning.practice.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import jakarta.persistence.LockModeType;
import learning.practice.dto.PracticeSummary;
import learning.practice.entity.Practice;
import org.springframework.data.jpa.repository.*;

public interface PracticeRepository extends JpaRepository<Practice, UUID> {
    @Query("select new learning.practice.dto.PracticeSummary(p.id,p.version,p.modified) from Practice p order by p.modified desc,p.id")
    List<PracticeSummary> summaries();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Practice p where p.id=:id")
    Optional<Practice> lockById(UUID id);

    // 중복 INSERT도 같은 기본 키의 쓰기 잠금을 획득한다. 기존 본문과 버전은 보존한다.
    @Modifying
    @Query(value="""
        INSERT INTO practice(id,version,modified,progress)
        VALUES(UUID_TO_BIN(:id),1,UTC_TIMESTAMP(6),:progress)
        ON DUPLICATE KEY UPDATE id=practice.id
        """,nativeQuery=true)
    void insertIfAbsent(String id,String progress);

    @Query(value="SELECT 1",nativeQuery=true)
    int ping();
}
