package ru.vrazumi.core.card;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import ru.vrazumi.core.auth.CurrentUserId;
import ru.vrazumi.core.card.dto.CardResponse;
import ru.vrazumi.core.card.dto.CreateCardRequest;

@RestController
@RequestMapping("/api/cards/{cardId}")
@RequiredArgsConstructor
public class CardEditController {
  private final CardService cardService;

  @PutMapping
  public CardResponse update(@PathVariable Long cardId, @Valid @RequestBody CreateCardRequest request,
      @CurrentUserId Long userId) {
    return cardService.update(cardId, request, userId);
  }

  @DeleteMapping
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void delete(@PathVariable Long cardId, @CurrentUserId Long userId) {
    cardService.delete(cardId, userId);
  }
}
