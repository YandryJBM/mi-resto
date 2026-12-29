import { Controller, Get, Module } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Mesa } from './mesa.entity.js';

@ApiBearerAuth()
@Controller('mesas')
export class MesasController {
  constructor(@InjectRepository(Mesa) private readonly mesas: Repository<Mesa>) {}

  @Get()
  listar() {
    return this.mesas.find({ order: { numero: 'ASC' } });
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Mesa])],
  controllers: [MesasController],
})
export class MesasModule {}
