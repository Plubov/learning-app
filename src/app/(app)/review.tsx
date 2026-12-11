import { useLocalSearchParams } from 'expo-router';

import { FlashcardSession } from '@/components/flashcard-session';

/**
 * The flashcard review (Home's "Flashcards", or one deck from the course
 * and deck screens with ?deckId=…). The session itself is
 * src/components/flashcard-session.tsx, which the daily session also uses.
 */
export default function ReviewScreen() {
  const { deckId } = useLocalSearchParams<{ deckId?: string }>();
  return <FlashcardSession deckId={deckId} />;
}
