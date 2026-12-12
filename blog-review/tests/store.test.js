'use strict';

const assert = require('assert');
const seedData = require('../src/data/seedData.js');
const { createStore } = require('../src/core/store.js');
const renderers = require('../src/components/renderers.js');

// Test 1: Store initialization and filtering
const store = createStore({ initialData: seedData, storageKey: 'test_key' });
const initialBlogs = store.getFilteredBlogs();
const initialReviews = store.getFilteredReviews();
assert(initialBlogs.length === seedData.blogs.length, 'Should load all seed blogs');
assert(initialReviews.length === seedData.reviews.length, 'Should load all seed reviews');

// Test 2: Category filtering
store.setUi({ categoryFilter: 'Movies' });
assert(
  store.getFilteredBlogs().every((b) => b.category === 'Movies'),
  'All filtered blogs should belong to Movies'
);
assert(
  store.getFilteredReviews().every((r) => r.mediaType === 'Movies'),
  'All filtered reviews should belong to Movies'
);
store.setUi({ categoryFilter: 'All' });

// Test 3: Adding a review & helpful upvote toggle
const createdReview = store.addReview({
  mediaTitle: 'The Batman',
  mediaType: 'Movies',
  releaseYear: 2022,
  rating: 5,
  headline: 'Moody noir perfection',
  body: 'Incredible score and detective focus.',
  pros: ['Cinematography', 'Score'],
  cons: ['Long runtime'],
  reviewerName: 'Tester',
  reviewerType: 'Audience',
  containsSpoiler: false
});
assert(createdReview.id, 'Created review should have an ID');
assert(store.getFilteredReviews().length === seedData.reviews.length + 1, 'Review count should increase');

store.toggleHelpful(createdReview.id);
assert(store.isHelpfulVoted(createdReview.id) === true, 'Helpful vote should be active');
assert(
  store.getFilteredReviews().find((r) => r.id === createdReview.id).helpfulCount === 1,
  'Helpful count should increment'
);

store.toggleHelpful(createdReview.id);
assert(store.isHelpfulVoted(createdReview.id) === false, 'Helpful vote should toggle off');

// Test 4: Adding a blog, bookmarking, and commenting
const createdBlog = store.addBlog({
  title: 'Test Essay on Noir Lighting',
  category: 'Movies',
  subCategory: 'Analysis',
  excerpt: 'Exploring shadows in cinema.',
  content: 'Paragraph one.\n\nParagraph two.',
  tags: ['Noir', 'Lighting'],
  author: 'Unit Tester',
  readTime: '2 min read'
});
assert(createdBlog.content.length === 2, 'Should split paragraphs cleanly');

store.toggleBookmark(createdBlog.id);
assert(store.isBookmarked(createdBlog.id) === true, 'Blog should be bookmarked');

const comment = store.addBlogComment(createdBlog.id, 'Reader', 'Great breakdown!');
assert(comment && comment.text === 'Great breakdown!', 'Comment should be added');

// Test 5: XSS escaping in renderers
const escaped = renderers.escapeHtml('<script>alert("xss")</script>');
assert(!escaped.includes('<script>'), 'escapeHtml must neutralize script tags');

// Test 6: Reset restores defaults
store.resetAll();
assert(store.getFilteredBlogs().length === seedData.blogs.length, 'Reset should restore blog count');
assert(store.getFilteredReviews().length === seedData.reviews.length, 'Reset should restore review count');

console.log('All Blogs & Reviews module tests passed!');
