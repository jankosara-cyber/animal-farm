create table if not exists schema_migrations (
	id text primary key,
	applied_at timestamptz not null default now()
);

create table if not exists articles (
	id bigint generated always as identity primary key,
	slug text not null,
	title text not null,
	description text not null,
	body text not null,
	published_at timestamptz,
	place text not null,
	status text not null,
	series text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	constraint articles_slug_unique unique (slug),
	constraint articles_status_check check (status in ('intact', 'partial', 'corrupted'))
);

create index if not exists articles_published_at_idx
	on articles (published_at desc)
	where published_at is not null;

create table if not exists article_tags (
	article_id bigint not null references articles (id) on delete cascade,
	tag text not null,
	primary key (article_id, tag)
);

create index if not exists article_tags_tag_idx on article_tags (tag);

create table if not exists article_images (
	id bigint generated always as identity primary key,
	article_id bigint not null references articles (id) on delete cascade,
	filename text not null,
	alt text not null default '',
	caption text,
	content_type text not null,
	bytes bytea not null,
	sort_order integer not null default 0,
	constraint article_images_article_filename_unique unique (article_id, filename)
);

create index if not exists article_images_article_id_idx on article_images (article_id);
