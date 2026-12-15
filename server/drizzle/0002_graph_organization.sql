CREATE TABLE "folders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" varchar(48) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "folders_owner_id_id_unique" UNIQUE("owner_id","id"),
	CONSTRAINT "folder_name_present" CHECK (btrim("folders"."name") <> '')
);
--> statement-breakpoint
CREATE TABLE "graph_workspace_labels" (
	"owner_id" uuid NOT NULL,
	"graph_id" uuid NOT NULL,
	"label_id" uuid NOT NULL,
	CONSTRAINT "graph_workspace_labels_graph_id_label_id_pk" PRIMARY KEY("graph_id","label_id")
);
--> statement-breakpoint
CREATE TABLE "workspace_labels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" varchar(48) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"color" varchar(7) NOT NULL,
	CONSTRAINT "workspace_labels_owner_id_id_unique" UNIQUE("owner_id","id"),
	CONSTRAINT "label_name_present" CHECK (btrim("workspace_labels"."name") <> ''),
	CONSTRAINT "label_hex_color" CHECK ("workspace_labels"."color" ~ '^#[a-fA-F0-9]{6}$')
);
--> statement-breakpoint
ALTER TABLE "graphs" ADD COLUMN "is_favorite" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "graphs" ADD COLUMN "pinned_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "folders" ADD CONSTRAINT "folders_owner_id_app_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "graphs" ADD CONSTRAINT "graphs_owner_id_id_unique" UNIQUE("owner_id","id");--> statement-breakpoint
ALTER TABLE "graph_workspace_labels" ADD CONSTRAINT "assignment_owned_graph" FOREIGN KEY ("owner_id","graph_id") REFERENCES "public"."graphs"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "graph_workspace_labels" ADD CONSTRAINT "assignment_owned_label" FOREIGN KEY ("owner_id","label_id") REFERENCES "public"."workspace_labels"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_labels" ADD CONSTRAINT "workspace_labels_owner_id_app_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."app_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "folders_owner_name" ON "folders" USING btree ("owner_id",lower("name"));--> statement-breakpoint
CREATE INDEX "assignments_owner_label_idx" ON "graph_workspace_labels" USING btree ("owner_id","label_id");--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_labels_owner_name" ON "workspace_labels" USING btree ("owner_id",lower("name"));--> statement-breakpoint
ALTER TABLE "graphs" ADD CONSTRAINT "graph_owned_folder" FOREIGN KEY ("owner_id","folder_id") REFERENCES "public"."folders"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "graphs_owner_folder_idx" ON "graphs" USING btree ("owner_id","folder_id");--> statement-breakpoint
ALTER TABLE "graphs" ADD CONSTRAINT "folder_requires_owner" CHECK ("graphs"."folder_id" is null or "graphs"."owner_id" is not null);
