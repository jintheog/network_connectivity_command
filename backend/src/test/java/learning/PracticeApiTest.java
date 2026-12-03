package learning;

import java.net.URI;
import java.net.http.*;
import java.util.UUID;
import java.util.List;
import java.util.concurrent.Executors;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.mysql.MySQLContainer;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
class PracticeApiTest {
    static final MySQLContainer mysql = new MySQLContainer("mysql:8.4.8");
    @DynamicPropertySource
    static void database(DynamicPropertyRegistry props) {
        mysql.start();
        props.add("spring.datasource.url",mysql::getJdbcUrl);
        props.add("spring.datasource.username",mysql::getUsername);
        props.add("spring.datasource.password",mysql::getPassword);
    }
    final ObjectMapper json=new ObjectMapper();
    @LocalServerPort int port;
    final HttpClient client = HttpClient.newHttpClient();

    HttpResponse<String> call(String method, String path, String body) throws Exception {
        var req = HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+"/api"+path))
            .header("Content-Type","application/json")
            .method(method, HttpRequest.BodyPublishers.ofString(body)).build();
        return client.send(req,HttpResponse.BodyHandlers.ofString());
    }

    @Test void createRestoreUpdateConflictAndDelete() throws Exception {
        String id = UUID.randomUUID().toString();
        String path = "/practices/"+id;
        String body = """
            {"id":"%s","version":0,"progress":{"scenario":"ssh","phase":2,"mode":"real","test":"ssh","place":"win","p":{"target":"10.0.0.18","port":"22","user":"tester"},"why":"확인","text":"원문","line":"","whole":false,"editing":null,"records":[],"answers":["","","",""]}}
            """.formatted(id).replace("원문","원문"+"가나다\\n".repeat(12000));
        assertEquals(201,call("POST","/practices",body).statusCode());
        assertEquals(201,call("POST","/practices",body).statusCode());
        assertTrue(call("GET","/practices","").body().contains(id));
        assertTrue(call("GET",path,"").body().contains("원문"));
        String update = body.replace("\"version\":0","\"version\":1").replace("원문","수정한 기록");
        assertEquals(200,call("PUT",path,update).statusCode());
        assertEquals(409,call("PUT",path,body).statusCode());
        assertTrue(call("GET",path,"").body().contains("수정한 기록"));
        assertEquals(204,call("DELETE",path+"?version=2","").statusCode());
        assertEquals(404,call("GET",path,"").statusCode());
    }

    @Test void concurrentRequestsPreserveOneWinner() throws Exception {
        var id=UUID.randomUUID();
        String path="/practices/"+id;
        String original="""
            {"id":"%s","version":0,"progress":{"scenario":"ssh","mode":"example","phase":1,"test":"tcp","place":"win","p":{"target":"vm","port":"22","user":"tester"},"why":"첫 검사","text":"한글\\n두 번째 줄","line":"","whole":false,"editing":null,"answers":["","","",""],"records":[]}}
            """.formatted(id);
        try (var executor=Executors.newFixedThreadPool(2)) {
            var a=executor.submit(()->call("POST","/practices",original));
            var b=executor.submit(()->call("POST","/practices",original));
            assertEquals(201,a.get().statusCode());
            assertEquals(201,b.get().statusCode());
            assertEquals(1,json.readTree(a.get().body()).get("version").asInt());
            String update=original.replace("\"version\":0","\"version\":1");
            var first=executor.submit(()->call("PUT",path,update.replace("첫 검사","창 하나")));
            var second=executor.submit(()->call("PUT",path,update.replace("첫 검사","창 둘")));
            var results=List.of(first.get(),second.get());
            assertEquals(List.of(200,409),results.stream().map(HttpResponse::statusCode).sorted().toList());
            var winner=json.readTree(results.stream().filter(r->r.statusCode()==200).findFirst().orElseThrow().body());
            assertEquals(winner,json.readTree(call("GET",path,"").body()));
            assertEquals(2,winner.get("version").asInt());
            assertEquals("한글\n두 번째 줄",winner.at("/progress/text").asString());
            assertEquals(409,call("DELETE",path+"?version=1","").statusCode());
            assertEquals(204,call("DELETE",path+"?version=2","").statusCode());
        }
    }
}
