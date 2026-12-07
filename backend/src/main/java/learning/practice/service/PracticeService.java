package learning.practice.service;

import java.util.List;
import java.util.UUID;
import learning.practice.dto.*;
import learning.practice.entity.Practice;
import learning.practice.repository.PracticeRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.JsonNode;
import java.util.Set;

@Service
@Transactional(readOnly=true)
public class PracticeService {
    private final PracticeRepository records;
    private final ObjectMapper json;
    public PracticeService(PracticeRepository records,ObjectMapper json) {
        this.records=records;
        this.json=json;
    }
    public void checkDatabase() { records.ping(); }
    public List<PracticeSummary> list() { return records.summaries(); }
    private PracticeDetail detail(Practice row) {
        return new PracticeDetail(row.id(),row.version(),json.readTree(row.progress()));
    }
    public PracticeDetail get(UUID id) {
        return detail(records.findById(id).orElseThrow(PracticeService::missing));
    }
    private static ResponseStatusException missing() { return new ResponseStatusException(HttpStatus.NOT_FOUND); }
    private static ResponseStatusException conflict() { return new ResponseStatusException(HttpStatus.CONFLICT); }
    private Practice locked(UUID id) { return records.lockById(id).orElseThrow(PracticeService::missing); }

    private String payload(UUID id,SaveRequest request) {
        var p=request.progress();
        if (id==null || !id.equals(request.id()) || p==null || !"ssh".equals(p.path("scenario").asString(""))
                || !p.path("records").isArray() || !p.path("phase").isIntegralNumber()
                || p.path("phase").asInt()<0 || p.path("phase").asInt()>5
                || !Set.of("real","example").contains(p.path("mode").asString(""))
                || !contextValid(p) || !p.path("answers").isArray() || p.path("answers").size()!=4
                || !p.has("editing") || (!p.path("editing").isNull() && (!p.path("editing").isIntegralNumber()
                || p.path("editing").asInt()<0 || p.path("editing").asInt()>=p.path("records").size()))
                || (p.path("phase").asInt()>=4 && p.path("records").isEmpty())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        for (var answer:p.path("answers")) if (!answer.isString()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        for (var attempt:p.path("records")) {
            if (!contextValid(attempt) || !strings(attempt,"cmd","target","fact","next"))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        String encoded=json.writeValueAsString(p);
        if (encoded.length()>2_000_000) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        return encoded;
    }
    private boolean contextValid(JsonNode p) {
        return Set.of("win","vm").contains(p.path("place").asString(""))
            && Set.of("addr","ping","ss","tcp","ssh").contains(p.path("test").asString(""))
            && strings(p.path("p"),"target","port","user") && strings(p,"why","text","line")
            && p.path("whole").isBoolean();
    }
    private boolean strings(JsonNode p,String... keys) {
        for (String key:keys) if (!p.path(key).isString()) return false;
        return true;
    }

    @Transactional
    public PracticeDetail create(SaveRequest request) {
        if (request.version()!=0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        String encoded=payload(request.id(),request);
        records.insertIfAbsent(request.id().toString(),encoded);
        var saved=detail(locked(request.id()));
        if (!saved.progress().equals(request.progress())) throw conflict();
        return saved;
    }
    @Transactional
    public PracticeDetail update(UUID id,SaveRequest request) {
        String encoded=payload(id,request);
        var saved=locked(id);
        if (saved.version()!=request.version()) {
            if (detail(saved).progress().equals(request.progress())) return detail(saved);
            throw conflict();
        }
        saved.revise(encoded);
        return detail(saved);
    }
    @Transactional
    public void delete(UUID id,long version) {
        var saved=locked(id);
        if (saved.version()!=version) throw conflict();
        records.delete(saved);
    }
}
