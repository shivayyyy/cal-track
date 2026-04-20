// ============================================================================
// Domain Events — Node.js EventEmitter for cross-cutting concerns
// Full type-safe event map matching Infrastructure Docs §4.1
// ============================================================================

import { EventEmitter } from 'events';

export interface SessionCompletedEvent {
  userId: string;
  sessionId: string;
  weekISO: string;
}

export interface SetLoggedEvent {
  userId: string;
  exerciseId: string;
  sessionId: string;
}

export interface PRUpdatedEvent {
  userId: string;
  exerciseId: string;
}

export interface ExerciseUpdatedEvent {
  exerciseId: string;
  catalogVersion: number;
}

export interface RoutineUpdatedEvent {
  userId: string;
  weekISO?: string;
}

export interface NoteMutatedEvent {
  userId: string;
}

export interface AchievementUnlockedEvent {
  userId: string;
  achievementId: string;
}

export interface EnrollmentUpdatedEvent {
  userId: string;
  weekISO?: string;
}

export interface BodyLogCreatedEvent {
  userId: string;
}

export interface GoalUpdatedEvent {
  userId: string;
}

export interface ProfileUpdatedEvent {
  userId: string;
}

// Typed event map — matches every row in Infrastructure Docs §4.1
export interface DomainEventMap {
  'session.completed': SessionCompletedEvent;
  'set.logged': SetLoggedEvent;
  'pr.updated': PRUpdatedEvent;
  'exercise.updated': ExerciseUpdatedEvent;
  'routine.updated': RoutineUpdatedEvent;
  'note.mutated': NoteMutatedEvent;
  'achievement.unlocked': AchievementUnlockedEvent;
  'enrollment.updated': EnrollmentUpdatedEvent;
  'body_log.created': BodyLogCreatedEvent;
  'goal.updated': GoalUpdatedEvent;
  'profile.updated': ProfileUpdatedEvent;
}

class TypedEventEmitter {
  private emitter = new EventEmitter();

  on<K extends keyof DomainEventMap>(event: K, listener: (data: DomainEventMap[K]) => void): this {
    this.emitter.on(event, listener);
    return this;
  }

  emit<K extends keyof DomainEventMap>(event: K, data: DomainEventMap[K]): boolean {
    return this.emitter.emit(event, data);
  }

  removeAllListeners<K extends keyof DomainEventMap>(event?: K): this {
    this.emitter.removeAllListeners(event);
    return this;
  }
}

export const domainEvents = new TypedEventEmitter();
