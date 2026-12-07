package learning.practice.controller;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import learning.practice.dto.*;
import learning.practice.service.PracticeService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class PracticeController {
    private final PracticeService service;
    public PracticeController(PracticeService service) { this.service=service; }

    @GetMapping("/health")
    public Map<String,String> health() {
        service.checkDatabase();
        return Map.of("app","network-learning-ssh");
    }
    @GetMapping("/practices")
    public List<PracticeSummary> list() { return service.list(); }
    @GetMapping("/practices/{id}")
    public PracticeDetail get(@PathVariable UUID id) { return service.get(id); }
    @PostMapping("/practices")
    @ResponseStatus(HttpStatus.CREATED)
    public PracticeDetail create(@RequestBody SaveRequest request) { return service.create(request); }
    @PutMapping("/practices/{id}")
    public PracticeDetail update(@PathVariable UUID id,@RequestBody SaveRequest request) {
        return service.update(id,request);
    }
    @DeleteMapping("/practices/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id,@RequestParam long version) { service.delete(id,version); }
}
