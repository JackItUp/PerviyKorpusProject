package ru.vrazumi.core.deck;

import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.vrazumi.core.deck.dto.CreateDeckRequest;
import ru.vrazumi.core.deck.dto.DeckResponse;
import ru.vrazumi.core.group.DeckGroupService;
import ru.vrazumi.core.user.UserService;

/**
 * Колоды текущего пользователя. Чужая колода неотличима от несуществующей (404): так не раскрываем,
 * что она есть.
 */
@Service
@RequiredArgsConstructor
public class DeckService {

  private final DeckRepository deckRepository;
  private final DeckMapper deckMapper;
  private final UserService userService;
  private final DeckGroupService deckGroupService;

  @Transactional
  public DeckResponse create(CreateDeckRequest request, Long userId) {
    Deck deck = deckMapper.toEntity(request);
    deck.setOwner(userService.getReference(userId));
    if (request.tags() != null) replaceTags(deck, request.tags());
    return deckMapper.toResponse(deckRepository.save(deck), 0);
  }

  @Transactional(readOnly = true)
  public List<DeckResponse> findAll(Long userId) {
    return deckRepository.findAllWithCardCount(userId).stream().map(this::toResponse).toList();
  }

  @Transactional(readOnly = true)
  public DeckResponse findById(Long deckId, Long userId) {
    return deckRepository
        .findWithCardCountById(deckId, userId)
        .map(this::toResponse)
        .orElseThrow(() -> new DeckNotFoundException(deckId));
  }

  /** Переносит колоду в группу пользователя или убирает из группы ({@code groupId == null}). */
  @Transactional
  public DeckResponse moveToGroup(Long deckId, Long groupId, Long userId) {
    Deck deck = getExisting(deckId, userId);
    deck.setGroup(groupId == null ? null : deckGroupService.getExisting(groupId, userId));
    return findById(deckId, userId);
  }

  /** Колода пользователя для других фич (карточки, изучение). Бросает 404, если её нет. */
  @Transactional(readOnly = true)
  public Deck getExisting(Long deckId, Long userId) {
    return deckRepository
        .findByIdAndOwnerId(deckId, userId)
        .orElseThrow(() -> new DeckNotFoundException(deckId));
  }

  /** Проверка, что колода есть и принадлежит пользователю, без загрузки. Иначе 404. */
  @Transactional(readOnly = true)
  public void ensureExists(Long deckId, Long userId) {
    if (!deckRepository.existsByIdAndOwnerId(deckId, userId)) {
      throw new DeckNotFoundException(deckId);
    }
  }

  private DeckResponse toResponse(DeckWithCardCount row) {
    return deckMapper.toResponse(row.deck(), row.cardCount());
  }
  @Transactional
  public DeckResponse update(Long deckId, CreateDeckRequest request, Long userId) {
    Deck deck = getExisting(deckId, userId);
    deck.setTitle(request.title());
    deck.setDescription(request.description());
    if (request.tags() != null) replaceTags(deck, request.tags());
    deckRepository.flush();
    return findById(deckId, userId);
  }

  @Transactional
  public void delete(Long deckId, Long userId) {
    deckRepository.delete(getExisting(deckId, userId));
  }

  @Transactional
  public DeckResponse updateTags(Long deckId, List<String> tags, Long userId) {
    Deck deck = getExisting(deckId, userId);
    replaceTags(deck, tags);
    deckRepository.flush();
    return findById(deckId, userId);
  }

  private void replaceTags(Deck deck, List<String> tags) {
    var unique = new java.util.LinkedHashMap<String, String>();
    for (String tag : tags) {
      String text = tag.strip();
      unique.putIfAbsent(text.toLowerCase(java.util.Locale.ROOT), text);
    }
    deck.getTags().clear();
    deck.getTags().addAll(unique.values());
  }

}
