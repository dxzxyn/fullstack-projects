import { Controller, Post, UploadedFile, UploadedFiles, UseInterceptors } from '@nestjs/common'
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express'
import { UploadService } from './upload.service'

@Controller('api/upload')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async upload(@UploadedFile() file: Express.Multer.File) {
    const url = await this.uploadService.uploadFile(file)
    return { code: 0, data: { url }, message: '上传成功' }
  }

  @Post('batch')
  @UseInterceptors(FilesInterceptor('files'))
  async uploadBatch(@UploadedFiles() files: Express.Multer.File[]) {
    const urls = await this.uploadService.uploadFiles(files)
    return { code: 0, data: { urls }, message: '上传成功' }
  }
}
