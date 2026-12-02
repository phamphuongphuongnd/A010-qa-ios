/**
 * App entry. Background work must be registered at bundle load, before (or without) any screen rendering:
 * Android may start the JS runtime headless for the WorkManager job (fact expo-native-v2-gotchas — TaskManager.defineTask
 * must not live in a route file). package.json "main" points here instead of "expo-router/entry".
 * S1: import the weekly automatic backup task (expo-background-task) here, above the router.
 */
import 'expo-router/entry';
