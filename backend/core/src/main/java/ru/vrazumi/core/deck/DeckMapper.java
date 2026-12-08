package ru.vrazumi.core.deck;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import ru.vrazumi.core.deck.dto.CreateDeckRequest;
import ru.vrazumi.core.deck.dto.DeckResponse;

@Mapper
public interface DeckMapper {

  @Mapping(target = "id", ignore = true)
  @Mapping(target = "owner", ignore = true)
  @Mapping(target = "group", ignore = true)
  @Mapping(target = "tags", ignore = true)
  Deck toEntity(CreateDeckRequest request);

  @Mapping(target = "cardCount", source = "cardCount")
  @Mapping(target = "groupId", source = "deck.group.id")
  @Mapping(target = "tags", source = "deck.tags")
  DeckResponse toResponse(Deck deck, long cardCount);
}
