<?php

declare(strict_types=1);

namespace Interhair\Content\Infra\Repository;

use Interhair\Content\Domain\Aggregate\Video;
use Interhair\Content\Domain\Aggregate\VideoSnapshot;
use Interhair\Content\Domain\Contract\VideoRepositoryInterface;
use Interhair\Content\Domain\ValueObject\VideoAccessLevel;
use Interhair\Content\Domain\ValueObject\VideoStatus;
use Interhair\Content\Domain\ValueObject\YoutubeId;
use Interhair\Shared\Domain\ValueObject\NonEmptyString;
use Interhair\Shared\Domain\ValueObject\Uuid;
use PDO;
use DateTimeImmutable;

final class PostgresVideoRepository implements VideoRepositoryInterface
{
    public function __construct(
        private readonly PDO $pdo,
    ) {}

    public function save(Video $video): void
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO store_videos (uuid, title, youtube_id, description, status, access_level, sort_order, created_at, updated_at)
             VALUES (:uuid, :title, :youtube_id, :description, :status, :access_level, :sort_order, :created_at, :updated_at)
             ON CONFLICT (uuid) DO UPDATE SET
                 title        = EXCLUDED.title,
                 youtube_id   = EXCLUDED.youtube_id,
                 description  = EXCLUDED.description,
                 status       = EXCLUDED.status,
                 access_level = EXCLUDED.access_level,
                 sort_order   = EXCLUDED.sort_order,
                 updated_at   = EXCLUDED.updated_at'
        );

        $stmt->execute([
            'uuid'         => $video->id()->value(),
            'title'        => $video->title()->value(),
            'youtube_id'   => $video->youtubeId()->value(),
            'description'  => $video->description(),
            'status'       => $video->status()->value,
            'access_level' => $video->accessLevel()->value,
            'sort_order'   => $video->sortOrder(),
            'created_at'   => $video->createdAt()->format('Y-m-d H:i:s'),
            'updated_at'   => $video->updatedAt()->format('Y-m-d H:i:s'),
        ]);
    }

    public function findById(Uuid $id): ?Video
    {
        $stmt = $this->pdo->prepare('SELECT * FROM store_videos WHERE uuid = :uuid');
        $stmt->execute(['uuid' => $id->value()]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row ? $this->hydrate($row) : null;
    }

    public function delete(Uuid $id): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM store_videos WHERE uuid = :uuid');
        $stmt->execute(['uuid' => $id->value()]);
    }

    public function findAll(bool $onlyActive = false): array
    {
        $where = $onlyActive ? "WHERE status = 'active'" : '';
        $stmt  = $this->pdo->query("SELECT * FROM store_videos {$where} ORDER BY sort_order ASC, created_at ASC");

        return array_map(fn ($row) => $this->hydrate($row), $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    private function hydrate(array $row): Video
    {
        return Video::open(new VideoSnapshot(
            id:          Uuid::from($row['uuid']),
            title:       NonEmptyString::from($row['title']),
            youtubeId:   YoutubeId::from($row['youtube_id']),
            description: $row['description'],
            status:      VideoStatus::from($row['status']),
            accessLevel: VideoAccessLevel::from($row['access_level'] ?? 'free'),
            sortOrder:   (int) $row['sort_order'],
            createdAt:   new DateTimeImmutable($row['created_at']),
            updatedAt:   new DateTimeImmutable($row['updated_at']),
        ));
    }
}
