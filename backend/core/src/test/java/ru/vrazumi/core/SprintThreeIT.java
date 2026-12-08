package ru.vrazumi.core;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

class SprintThreeIT extends AbstractIntegrationTest {
  @BeforeEach
  void signIn() throws Exception {
    actAs("alice");
  }

  @Test
  void deckAndCardEditAndCascadeDeletion() throws Exception {
    long deck = create("/api/decks", """
        {"title":"Original"}
        """);
    String cards = "/api/decks/" + deck + "/cards";
    long card = create(cards, """
        {"question":"Q","answer":"A"}
        """);
    String cardUrl = "/api/cards/" + card;
    change(cardUrl, """
        {"question":"Q2","type":"MULTIPLE_CHOICE","options":[{"text":"A","correct":true},{"text":"B","correct":false}]}
        """).andExpect(status().isOk()).andExpect(jsonPath("$.options.length()").value(2));
    change(cardUrl, """
        {"question":"Q3","type":"MULTIPLE_CHOICE","options":[{"text":"C","correct":false},{"text":"D","correct":true}]}
        """).andExpect(status().isOk()).andExpect(jsonPath("$.options[0].text").value("C"));
    change(cardUrl, """
        {"question":"Q4","answer":"A4"}
        """).andExpect(status().isOk()).andExpect(jsonPath("$.options").isEmpty());
    change(cardUrl, """
        {"question":"","answer":"A"}
        """).andExpect(status().isBadRequest());
    postJson(cardUrl + "/review", """
        {"rating":"KNOW"}
        """).andExpect(status().isCreated());
    change("/api/decks/" + deck, """
        {"title":"Updated","description":"Description","tags":[" Math ","math","Exam"]}
        """).andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Updated"))
        .andExpect(jsonPath("$.tags.length()").value(2));
    mvc.perform(get("/api/decks/{id}", deck)).andExpect(jsonPath("$.tags[0]").value("Math"));
    mvc.perform(delete(cardUrl)).andExpect(status().isNoContent());
    assertThat(jdbc.queryForObject("SELECT count(*) FROM review", Long.class)).isZero();
    long second = create(cards, """
        {"question":"Second","answer":"Answer"}
        """);
    postJson("/api/cards/" + second + "/review", """
        {"rating":"EASY"}
        """).andExpect(status().isCreated());
    mvc.perform(delete("/api/decks/{id}", deck)).andExpect(status().isNoContent());
    assertThat(jdbc.queryForObject("SELECT count(*) FROM card", Long.class)).isZero();
    assertThat(jdbc.queryForObject("SELECT count(*) FROM review", Long.class)).isZero();
    assertThat(jdbc.queryForObject("SELECT count(*) FROM deck_tag", Long.class)).isZero();
  }

  @Test
  void nestedGroupsAndOwnership() throws Exception {
    long parent = create("/api/groups", "{\"name\":\"Parent\"}");
    long child = create("/api/groups", "{\"name\":\"Child\",\"parentId\":" + parent + "}");
    mvc.perform(get("/api/groups/{id}", child)).andExpect(jsonPath("$.parentId").value(parent));
    long deck = create("/api/decks", "{\"title\":\"Deck\"}");
    long card = create("/api/decks/" + deck + "/cards", "{\"question\":\"Q\",\"answer\":\"A\"}");
    String bob = bearerOf("bob");
    mvc.perform(post("/api/groups").header(HttpHeaders.AUTHORIZATION, bob)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"name\":\"Foreign\",\"parentId\":" + parent + "}"))
        .andExpect(status().isNotFound());
    mvc.perform(put("/api/decks/{id}/tags", deck).header(HttpHeaders.AUTHORIZATION, bob)
        .contentType(MediaType.APPLICATION_JSON).content("{\"tags\":[\"X\"]}"))
        .andExpect(status().isNotFound());
    mvc.perform(put("/api/cards/{id}", card).header(HttpHeaders.AUTHORIZATION, bob)
        .contentType(MediaType.APPLICATION_JSON).content("{\"question\":\"X\",\"answer\":\"Y\"}"))
        .andExpect(status().isNotFound());
    mvc.perform(delete("/api/cards/{id}", card).header(HttpHeaders.AUTHORIZATION, bob))
        .andExpect(status().isNotFound());
    mvc.perform(delete("/api/decks/{id}", deck).header(HttpHeaders.AUTHORIZATION, bob))
        .andExpect(status().isNotFound());
    mvc.perform(delete("/api/groups/{id}", parent)).andExpect(status().isNoContent());
    mvc.perform(get("/api/groups/{id}", child)).andExpect(jsonPath("$.parentId").isEmpty());
  }

  private ResultActions postJson(String uri, String body) throws Exception {
    return mvc.perform(post(uri).contentType(MediaType.APPLICATION_JSON).content(body));
  }

  private ResultActions change(String uri, String body) throws Exception {
    return mvc.perform(put(uri).contentType(MediaType.APPLICATION_JSON).content(body));
  }

  private long create(String uri, String body) throws Exception {
    String response = postJson(uri, body).andExpect(status().isCreated())
        .andReturn().getResponse().getContentAsString();
    return ((Number) JsonPath.read(response, "$.id")).longValue();
  }
}
